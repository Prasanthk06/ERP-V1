import { env } from '@/config/env';
import { PROVISIONAL_ONBOARDING_QUESTIONS } from '@/constants/onboarding.constants';
import { readMockDb, writeMockDb } from '@/mocks/db.mock';
import type { ApiResponse } from '@/types/api.types';
import type { OnboardingQuestion, OnboardingSession } from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';

export const onboardingService = {
  async getQuestions(): Promise<OnboardingQuestion[]> {
    if (env.useMockApi) {
      await mockDelay(180);
      return PROVISIONAL_ONBOARDING_QUESTIONS;
    }
    const { data } = await apiClient.get<ApiResponse<OnboardingQuestion[]>>('/onboarding/questions');
    return data.data;
  },

  async startSession(orderId: string): Promise<OnboardingSession> {
    if (env.useMockApi) {
      await mockDelay(320);
      const db = readMockDb();
      const existing = db.onboardingSessions.find((s) => s.orderId === orderId);
      if (existing) {
        return existing;
      }

      const order = db.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new ApiClientError({
          message: 'Verified order not found for onboarding initialization.',
          code: 'ORDER_NOT_FOUND',
          statusCode: 404,
        });
      }

      if (order.paymentStatus !== 'payment_successful') {
        throw new ApiClientError({
          message: 'Onboarding requires backend-verified payment completion.',
          code: 'PAYMENT_NOT_VERIFIED',
          statusCode: 403,
        });
      }

      const session: OnboardingSession = {
        sessionId: `onb-sess-${Date.now()}`,
        orderId: order.id,
        customerId: order.customerId,
        customerName: order.customerName,
        companyName: order.companyName,
        serviceId: order.serviceId,
        serviceName: order.serviceName,
        status: 'in_progress',
        currentQuestionIndex: 0,
        completionPercentage: 0,
        answers: [],
        aiEnabled: env.enableAiChat,
        startedAt: new Date().toISOString(),
      };

      order.onboardingSessionId = session.sessionId;
      order.onboardingStatus = 'in_progress';
      db.onboardingSessions.unshift(session);

      const cust = db.customers.find((c) => c.id === order.customerId);
      if (cust) cust.onboardingStatus = 'in_progress';

      writeMockDb(db);
      return session;
    }

    const { data } = await apiClient.post<ApiResponse<OnboardingSession>>('/onboarding/session', {
      orderId,
    });
    return data.data;
  },

  async submitAnswer(payload: {
    sessionId: string;
    questionId: string;
    answer: string;
  }): Promise<OnboardingSession> {
    if (env.useMockApi) {
      await mockDelay(380);
      const db = readMockDb();
      const session = db.onboardingSessions.find((s) => s.sessionId === payload.sessionId);
      if (!session) {
        throw new ApiClientError({
          message: 'Onboarding session could not be located.',
          code: 'SESSION_NOT_FOUND',
          statusCode: 404,
        });
      }

      const question = PROVISIONAL_ONBOARDING_QUESTIONS.find((q) => q.id === payload.questionId);
      if (!question) {
        throw new ApiClientError({
          message: 'Invalid onboarding question identifier.',
          code: 'INVALID_QUESTION',
          statusCode: 400,
        });
      }

      const existingIdx = session.answers.findIndex((a) => a.questionId === payload.questionId);
      const answerRecord = {
        questionId: question.id,
        questionOrder: question.order,
        questionPrompt: question.prompt,
        answer: payload.answer.trim(),
        answeredAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        session.answers[existingIdx] = answerRecord;
      } else {
        session.answers.push(answerRecord);
      }

      const total = PROVISIONAL_ONBOARDING_QUESTIONS.length;
      const answeredCount = session.answers.length;
      session.currentQuestionIndex = Math.min(answeredCount, total);
      session.completionPercentage = Math.round((answeredCount / total) * 100);

      if (answeredCount >= total) {
        session.status = 'completed';
        session.completedAt = new Date().toISOString();
      } else {
        session.status = 'in_progress';
      }

      const order = db.orders.find((o) => o.id === session.orderId);
      if (order) {
        order.onboardingStatus = session.status;
        order.updatedAt = new Date().toISOString();
      }

      const customer = db.customers.find((c) => c.id === session.customerId);
      if (customer) {
        customer.onboardingStatus = session.status;
      }

      writeMockDb(db);
      return session;
    }

    const { data } = await apiClient.post<ApiResponse<OnboardingSession>>(
      '/onboarding/answer',
      payload
    );
    return data.data;
  },

  async getProgress(sessionId: string): Promise<OnboardingSession> {
    if (env.useMockApi) {
      await mockDelay(220);
      const session = readMockDb().onboardingSessions.find((s) => s.sessionId === sessionId);
      if (!session) {
        throw new ApiClientError({
          message: 'Saved onboarding session was not found.',
          code: 'SESSION_NOT_FOUND',
          statusCode: 404,
        });
      }
      return session;
    }

    const { data } = await apiClient.get<ApiResponse<OnboardingSession>>(
      `/onboarding/progress/${sessionId}`
    );
    return data.data;
  },
};


export type SupportCategory =
  | 'PRINTER'
  | 'SERVER'
  | 'WIFI';

export type SupportMode =
  | 'VOICE'
  | 'SCREEN_SHARE'
  | 'REMOTE_ACCESS';

export interface GuestIntake {
  name: string;
  email: string;
  phone: string;
  category: SupportCategory;
  issue: string;
}

export interface GuestRegistration {
  customerNumber: number;
  customerName: string;
  sessionId: string;
  category: SupportCategory;
  status: string;
  guestToken: string;
  guestTokenExpiresAt: string;
}

export interface GuestSupportSession {
  id: string;
  category: SupportCategory;
  issue: string;
  mode: SupportMode | null;
  status: string;
  assignedAt: string | null;
  closedAt: string | null;

  customer: {
    customerNumber: number;
    name: string;
  };

  agent: {
    id: string;
    name: string;
  } | null;
}

export const guestOnboardingService = {

  // ==================== GET QUESTIONS ====================

  async getQuestions(): Promise<unknown> {

    const { data } = await apiClient.get<
      ApiResponse<unknown>
    >('/onboarding/questions');

    return data.data;

  },

  // ==================== CREATE CUSTOMER ====================

  async submit(
    payload: GuestIntake
  ): Promise<GuestRegistration> {

    const { data } = await apiClient.post<
      ApiResponse<GuestRegistration>
    >('/onboarding/submit', payload);

    return data.data;

  },

  // ==================== SELECT MODE ====================

  async selectMode(
    guestToken: string,
    mode: SupportMode
  ) {

    const { data } = await apiClient.post<
      ApiResponse<{
        sessionId: string;
        mode: SupportMode;
        status: string;
      }>
    >(
      '/onboarding/mode',
      { mode },
      {
        headers: {
          Authorization: `Bearer ${guestToken}`,
        },
      }
    );

    return data.data;

  },

  // ==================== CHECK SESSION ====================

  async getSession(
    guestToken: string
  ): Promise<GuestSupportSession> {

    const { data } = await apiClient.get<
      ApiResponse<GuestSupportSession>
    >('/onboarding/session', {

      headers: {
        Authorization: `Bearer ${guestToken}`,
      },

    });

    return data.data;

  },

};

