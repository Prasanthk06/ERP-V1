import { env } from '@/config/env';
import { readMockDb, writeMockDb } from '@/mocks/db.mock';
import type { ApiResponse } from '@/types/api.types';
import type { ChatMessage, CustomerConversation } from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';

export const chatbotService = {
  async getConversationHistory(sessionId: string): Promise<CustomerConversation | null> {
    if (env.useMockApi) {
      await mockDelay(200);
      const db = readMockDb();
      return db.conversations.find((c) => c.sessionId === sessionId) ?? null;
    }
    const { data } = await apiClient.get<ApiResponse<CustomerConversation | null>>(
      `/chatbot/history/${sessionId}`
    );
    return data.data;
  },

  /**
   * Sends a user message to the backend AI conversation endpoint.
   * Note: AI provider orchestration happens strictly server-side; the frontend
   * never calls OpenAI or external AI providers directly.
   * Supports streaming callbacks via AbortSignal for stop-generation behavior.
   */
  async sendAiMessage(params: {
    sessionId: string;
    message: string;
    onChunk?: (partialText: string) => void;
    signal?: AbortSignal;
  }): Promise<ChatMessage> {
    if (!env.enableAiChat) {
      throw new ApiClientError({
        message: 'AI assistant integration is currently disabled pending corporate approval.',
        code: 'AI_CHAT_DISABLED',
        statusCode: 503,
      });
    }

    if (env.useMockApi) {
      const db = readMockDb();
      const session = db.onboardingSessions.find((s) => s.sessionId === params.sessionId);
      if (!session || session.status !== 'completed') {
        throw new ApiClientError({
          message: 'Complete all five onboarding questions before starting AI assistance.',
          code: 'ONBOARDING_INCOMPLETE',
          statusCode: 403,
        });
      }

      const fullMockReply =
        `**Demonstration AI Assistant Response (Mock Mode)**\n\n` +
        `Thank you for your inquiry regarding **${session.serviceName}** for **${session.companyName}**.\n\n` +
        `Based on your onboarding brief:\n` +
        `- Your request has been linked to Order \`${session.orderId}\`.\n` +
        `- Our advisory team will validate final deliverables, timeline milestones, and governance documentation during engagement kickoff.\n\n` +
        `> *Note: In production, responses are streamed exclusively from the Lin and S Corporation backend AI service.*`;

      const words = fullMockReply.split(' ');
      let accumulated = '';
      for (let i = 0; i < words.length; i += 1) {
        if (params.signal?.aborted) {
          throw new DOMException('Response generation stopped by user.', 'AbortError');
        }
        await mockDelay(28);
        accumulated = accumulated ? `${accumulated} ${words[i]}` : words[i];
        params.onChunk?.(accumulated);
      }

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        stage: 'ai',
        content: accumulated,
        timestamp: new Date().toISOString(),
        status: 'sent',
      };

      const userMsg: ChatMessage = {
        id: `usr-${Date.now() - 1}`,
        role: 'user',
        stage: 'ai',
        content: params.message,
        timestamp: new Date().toISOString(),
        status: 'sent',
      };

      let convo = db.conversations.find((c) => c.sessionId === params.sessionId);
      if (!convo) {
        convo = {
          id: `conv-${Date.now()}`,
          sessionId: params.sessionId,
          customerId: session.customerId,
          customerName: session.customerName,
          companyName: session.companyName,
          serviceName: session.serviceName,
          status: 'active',
          escalationRequested: false,
          startedAt: new Date().toISOString(),
          lastMessageAt: assistantMsg.timestamp,
          messages: [],
        };
        db.conversations.unshift(convo);
      }

      convo.messages.push(userMsg, assistantMsg);
      convo.lastMessageAt = assistantMsg.timestamp;
      writeMockDb(db);

      return assistantMsg;
    }

    const { data } = await apiClient.post<ApiResponse<ChatMessage>>(
      '/chatbot/message',
      { sessionId: params.sessionId, message: params.message },
      { signal: params.signal }
    );
    return data.data;
  },

  async escalateToHuman(payload: {
    sessionId: string;
    reason: string;
  }): Promise<{ escalationId: string; message: string }> {
    if (env.useMockApi) {
      await mockDelay(400);
      const db = readMockDb();
      const convo = db.conversations.find((c) => c.sessionId === payload.sessionId);
      const session = db.onboardingSessions.find((s) => s.sessionId === payload.sessionId);

      if (convo) {
        convo.status = 'escalated';
        convo.escalationRequested = true;
        convo.escalationReason = payload.reason;
        convo.messages.push({
          id: `sys-${Date.now()}`,
          role: 'system',
          stage: 'ai',
          content: `Human support escalation submitted: "${payload.reason}"`,
          timestamp: new Date().toISOString(),
        });
      }

      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        title: 'New Human Escalation Request',
        description: `${session?.companyName || 'Client'} requested specialist support: ${payload.reason}`,
        category: 'escalation',
        createdAt: new Date().toISOString(),
        read: false,
      });

      writeMockDb(db);
      return {
        escalationId: `ESC-${Math.floor(1000 + Math.random() * 9000)}`,
        message: 'Your request has been escalated to a Lin and S Corporation corporate advisor.',
      };
    }

    const { data } = await apiClient.post<ApiResponse<{ escalationId: string; message: string }>>(
      '/chatbot/escalate',
      payload
    );
    return data.data;
  },
};
