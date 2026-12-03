
import type { ApiResponse } from '@/types/api.types';

import type {
  AdminAuthResponse,
  AdminUser,
} from '@/types/domain.types';

import {
  apiClient,
  ApiClientError,
  clearStoredAdminToken,
  getStoredAdminToken,
  setStoredAdminToken,
} from './api';

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'AGENT' | 'CUSTOMER';
}

interface BackendAuthResponse {
  token: string;
  user: BackendUser;
}

// ==================== USER MAPPING ====================

function mapUser(user: BackendUser): AdminUser {

  if (user.role !== 'AGENT') {
    throw new ApiClientError({
      message: 'Employee access required.',
      code: 'ACCESS_DENIED',
      statusCode: 403,
    });
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,

    role: 'support_analyst',

    permissions: {
      manageServices: false,
      issueRefunds: false,
      viewConversations: true,
    },
  };

}

// ==================== TOKEN EXPIRY ====================

function getTokenExpiry(token: string): string {

  const payload = token.split('.')[1];

  const decoded = JSON.parse(
    atob(
      payload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
    )
  );

  if (!Number.isFinite(decoded.exp)) {
    throw new Error('Invalid token expiry');
  }

  return new Date(decoded.exp * 1000).toISOString();

}

// ==================== AUTH SERVICE ====================

export const authService = {

  async login(payload: {
    email: string;
    password: string;
    rememberSession: boolean;
  }): Promise<AdminAuthResponse> {

    clearStoredAdminToken();

    const { data } = await apiClient.post<
      ApiResponse<BackendAuthResponse>
    >('/auth/login', {

      email: payload.email.trim().toLowerCase(),

      password: payload.password,

    });

    const user = mapUser(data.data.user);

    const token = data.data.token;

    const expiresAt = getTokenExpiry(token);

    // Keep employee tokens within this browser session.

    setStoredAdminToken(token, false);

    return {
      token,
      expiresAt,
      user,
    };

  },

  // ==================== VERIFY SESSION ====================

  async verifySession(): Promise<AdminUser | null> {

    const token = getStoredAdminToken();

    if (!token) return null;

    try {

      const { data } = await apiClient.get<
        ApiResponse<BackendUser>
      >('/auth/me', {

        headers: {
          Authorization: `Bearer ${token}`,
        },

      });

      return mapUser(data.data);

    } catch {

      clearStoredAdminToken();

      return null;

    }

  },

  // ==================== LOGOUT ====================

  async logout(): Promise<void> {

    clearStoredAdminToken();

  },

};
