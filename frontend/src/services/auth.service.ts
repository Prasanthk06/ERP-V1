import { env } from '@/config/env';
import { MOCK_ADMIN_USER } from '@/mocks/crm.mock';
import type { ApiResponse } from '@/types/api.types';
import type { AdminAuthResponse, AdminUser } from '@/types/domain.types';
import {
  apiClient,
  ApiClientError,
  clearStoredAdminToken,
  getStoredAdminToken,
  mockDelay,
  setStoredAdminToken,
} from './api';

export const authService = {
  async login(payload: {
    email: string;
    password: string;
    rememberSession: boolean;
  }): Promise<AdminAuthResponse> {
    if (env.useMockApi) {
      await mockDelay(450);
      if (
        payload.email.toLowerCase() !== MOCK_ADMIN_USER.email.toLowerCase() ||
        payload.password !== 'AdminDemo@2026'
      ) {
        throw new ApiClientError({
          message: 'Invalid corporate administrator credentials.',
          code: 'AUTH_INVALID_CREDENTIALS',
          statusCode: 401,
        });
      }
      const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
      const token = `mock-jwt-lin-s-${Date.now()}`;
      setStoredAdminToken(token, payload.rememberSession);
      return {
        token,
        expiresAt,
        user: MOCK_ADMIN_USER,
      };
    }

    const { data } = await apiClient.post<ApiResponse<AdminAuthResponse>>('/admin/auth/login', payload);
    setStoredAdminToken(data.data.token, payload.rememberSession);
    return data.data;
  },

  async verifySession(): Promise<AdminUser | null> {
    const token = getStoredAdminToken();
    if (!token) return null;

    if (env.useMockApi) {
      await mockDelay(150);
      if (token.startsWith('mock-jwt-lin-s-')) {
        return MOCK_ADMIN_USER;
      }
      clearStoredAdminToken();
      return null;
    }

    try {
      const { data } = await apiClient.get<ApiResponse<AdminUser>>('/admin/auth/me');
      return data.data;
    } catch {
      clearStoredAdminToken();
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      if (!env.useMockApi) {
        await apiClient.post('/admin/auth/logout');
      }
    } finally {
      clearStoredAdminToken();
    }
  },
};
