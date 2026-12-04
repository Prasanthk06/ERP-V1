import type { ApiResponse } from '@/types/api.types';
import type { AdminAuthResponse, AdminUser } from '@/types/domain.types';
import {
  apiClient,
  ApiClientError,
  clearStoredAdminToken,
  getStoredAdminToken,
  setStoredAdminToken,
} from './api';

export type StaffRole = 'ADMIN' | 'AGENT' | 'SUPER_TECHNICIAN';

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole | 'CUSTOMER';
}

interface BackendAuthResponse {
  token: string;
  user: BackendUser;
}

export function getUserPortalRole(user: AdminUser | null | undefined): StaffRole | null {
  if (!user) return null;
  if (user.backendRole) return user.backendRole;
  if (user.role === 'super_admin') return 'ADMIN';
  if (user.role === 'operations_manager') return 'SUPER_TECHNICIAN';
  return 'AGENT';
}

export function getPortalDashboardPath(user: AdminUser | null | undefined): string {
  const role = getUserPortalRole(user);
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'SUPER_TECHNICIAN') return '/super-tech/dashboard';
  if (role === 'AGENT') return '/employee/dashboard';
  return '/admin/login';
}

// ==================== USER MAPPING ====================

function mapUser(user: BackendUser): AdminUser {
  if (user.role === 'ADMIN') {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'super_admin',
      backendRole: 'ADMIN',
      permissions: {
        manageServices: true,
        issueRefunds: true,
        viewConversations: true,
      },
    };
  }

  if (user.role === 'SUPER_TECHNICIAN') {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'operations_manager',
      backendRole: 'SUPER_TECHNICIAN',
      permissions: {
        manageServices: false,
        issueRefunds: false,
        viewConversations: true,
      },
    };
  }

  if (user.role === 'AGENT') {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'support_analyst',
      backendRole: 'AGENT',
      permissions: {
        manageServices: false,
        issueRefunds: false,
        viewConversations: true,
      },
    };
  }

  throw new ApiClientError({
    message: 'Authorized staff portal access required.',
    code: 'ACCESS_DENIED',
    statusCode: 403,
  });
}

// ==================== TOKEN EXPIRY ====================

function getTokenExpiry(token: string): string {
  const payload = token.split('.')[1];
  const decoded = JSON.parse(
    atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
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
    expectedRole?: StaffRole;
  }): Promise<AdminAuthResponse> {
    clearStoredAdminToken();

    const { data } = await apiClient.post<ApiResponse<BackendAuthResponse>>(
      '/auth/login',
      {
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      }
    );

    const user = mapUser(data.data.user);

    if (payload.expectedRole && user.backendRole !== payload.expectedRole) {
      throw new ApiClientError({
        message: `This account belongs to the ${
          user.backendRole === 'ADMIN'
            ? 'Admin'
            : user.backendRole === 'SUPER_TECHNICIAN'
              ? 'Super Technician'
              : 'Employee'
        } portal. Please switch tabs or sign in with matching credentials.`,
        code: 'PORTAL_MISMATCH',
        statusCode: 403,
      });
    }

    const token = data.data.token;
    const expiresAt = getTokenExpiry(token);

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
      const { data } = await apiClient.get<ApiResponse<BackendUser>>('/auth/me', {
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
