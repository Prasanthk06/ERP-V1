import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import type { ApiErrorResponse } from '@/types/api.types';

export class ApiClientError extends Error {
  public readonly statusCode?: number;
  public readonly code: string;
  public readonly isNetworkError: boolean;
  public readonly details?: Record<string, string[]>;

  constructor(options: {
    message: string;
    code: string;
    statusCode?: number;
    isNetworkError?: boolean;
    details?: Record<string, string[]>;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.details = options.details;
  }
}

const ADMIN_TOKEN_STORAGE_KEY = 'lins_admin_token';

export function getStoredAdminToken(): string | null {
  return (
    window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) ||
    window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY)
  );
}

export function setStoredAdminToken(token: string, remember: boolean): void {
  if (remember) {
    window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  }
}

export function clearStoredAdminToken(): void {
  window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
}

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

/**
 * Centralized Axios client for Lin and S Corporation backend REST endpoints.
 * VITE_API_BASE_URL already includes `/api`, so endpoint paths passed here
 * should start cleanly with `/services`, `/checkout/...`, `/admin/...`, etc.
 */
export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {

    const token = getStoredAdminToken();

    const url = config.url ?? '';

    const employeeEndpoint =
      url.startsWith('/admin/') ||
      url.startsWith('/agent/') ||
      url === '/auth/me' ||
      (
        url.startsWith('/invoices') &&
        !url.startsWith('/invoices/public/')
      );

    if (
      token &&
      employeeEndpoint &&
      !config.headers.Authorization
    ) {

      config.headers.Authorization = `Bearer ${token}`;

    }

    return config;

  }
);

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (!error.response) {
      return Promise.reject(
        new ApiClientError({
          message: 'Unable to connect to the server. Please verify your network connection and retry.',
          code: 'NETWORK_ERROR',
          isNetworkError: true,
        })
      );
    }

    const { status, data } = error.response;
    if (status === 401 && error.config?.url?.startsWith('/admin') && unauthorizedHandler) {
      unauthorizedHandler();
    }

    return Promise.reject(
      new ApiClientError({
        message: data?.error?.message || error.message || 'An unexpected server error occurred.',
        code: data?.error?.code || `HTTP_${status}`,
        statusCode: status,
        details: data?.error?.details,
      })
    );
  }
);

export function mockDelay(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
