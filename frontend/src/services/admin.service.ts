import { env } from '@/config/env';
import { MOCK_DASHBOARD_METRICS } from '@/mocks/crm.mock';
import { readMockDb, writeMockDb } from '@/mocks/db.mock';
import type { ApiResponse, ListQueryParams, PaginationMeta } from '@/types/api.types';
import type {
  AdminDashboardMetrics,
  AdminNotification,
  CorporateService,
  CustomerConversation,
  CustomerRecord,
  OnboardingSession,
  OrderRecord,
  PaymentTransaction,
} from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

function paginateAndFilter<T>(
  items: T[],
  params: ListQueryParams,
  matcher: (item: T, q: string) => boolean,
  statusExtractor?: (item: T) => string
): PaginatedResult<T> {
  const q = (params.search || '').trim().toLowerCase();
  const statusFilter = params.status || 'all';
  const filtered = items.filter((item) => {
    const matchesSearch = !q || matcher(item, q);
    const matchesStatus =
      statusFilter === 'all' || !statusExtractor || statusExtractor(item) === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const page = Math.max(1, params.page || 1);
  const pageSize = Math.max(1, params.pageSize || 6);
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = (page - 1) * pageSize;
  const paged = filtered.slice(start, start + pageSize);

  return {
    items: paged,
    meta: { page, pageSize, totalItems, totalPages },
  };
}

export const adminService = {
  async getDashboardMetrics(dateRange: ListQueryParams['dateRange'] = '30d'): Promise<AdminDashboardMetrics> {
    if (env.useMockApi) {
      await mockDelay(300);
      const db = readMockDb();
      const successfulPayments = db.payments.filter((p) => p.status === 'payment_successful');
      const totalRevenue = successfulPayments.reduce((acc, p) => acc + p.amount, 0);

      return {
        ...MOCK_DASHBOARD_METRICS,
        isMockData: true,
        kpis: {
          totalCustomers: db.customers.length,
          totalOrders: db.orders.length,
          totalRevenue,
          currency: 'USD',
          successfulPayments: successfulPayments.length,
          pendingPayments: db.payments.filter((p) => p.status === 'payment_pending').length,
          completedOnboarding: db.onboardingSessions.filter((s) => s.status === 'completed').length,
          pendingOnboarding: db.orders.filter((o) => o.onboardingStatus !== 'completed').length,
        },
        recentTransactions: db.payments.slice(0, 5),
        recentCustomers: db.customers.slice(0, 5),
        recentOnboarding: db.onboardingSessions.slice(0, 5),
      };
    }

    const { data } = await apiClient.get<ApiResponse<AdminDashboardMetrics>>('/admin/dashboard', {
      params: { dateRange },
    });
    return data.data;
  },

  async getCustomers(params: ListQueryParams = {}): Promise<PaginatedResult<CustomerRecord>> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      return paginateAndFilter(
        db.customers,
        params,
        (c, q) =>
          c.fullName.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.companyName.toLowerCase().includes(q),
        (c) => c.onboardingStatus
      );
    }

    const { data } = await apiClient.get<ApiResponse<CustomerRecord[]>>('/admin/customers', {
      params,
    });
    return {
      items: data.data,
      meta: data.meta ?? { page: 1, pageSize: 10, totalItems: data.data.length, totalPages: 1 },
    };
  },

  async getOrders(params: ListQueryParams = {}): Promise<PaginatedResult<OrderRecord>> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      return paginateAndFilter(
        db.orders,
        params,
        (o, q) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.serviceName.toLowerCase().includes(q),
        (o) => o.paymentStatus
      );
    }

    const { data } = await apiClient.get<ApiResponse<OrderRecord[]>>('/admin/orders', { params });
    return {
      items: data.data,
      meta: data.meta ?? { page: 1, pageSize: 10, totalItems: data.data.length, totalPages: 1 },
    };
  },

  async getPayments(params: ListQueryParams = {}): Promise<PaginatedResult<PaymentTransaction>> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      return paginateAndFilter(
        db.payments,
        params,
        (p, q) =>
          p.transactionId.toLowerCase().includes(q) ||
          p.orderNumber.toLowerCase().includes(q) ||
          p.customerName.toLowerCase().includes(q),
        (p) => p.status
      );
    }

    const { data } = await apiClient.get<ApiResponse<PaymentTransaction[]>>('/admin/payments', {
      params,
    });
    return {
      items: data.data,
      meta: data.meta ?? { page: 1, pageSize: 10, totalItems: data.data.length, totalPages: 1 },
    };
  },

  async getOnboardingRecords(params: ListQueryParams = {}): Promise<PaginatedResult<OnboardingSession>> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      return paginateAndFilter(
        db.onboardingSessions,
        params,
        (s, q) =>
          s.customerName.toLowerCase().includes(q) ||
          s.companyName.toLowerCase().includes(q) ||
          s.serviceName.toLowerCase().includes(q),
        (s) => s.status
      );
    }

    const { data } = await apiClient.get<ApiResponse<OnboardingSession[]>>('/admin/onboarding', {
      params,
    });
    return {
      items: data.data,
      meta: data.meta ?? { page: 1, pageSize: 10, totalItems: data.data.length, totalPages: 1 },
    };
  },

  async getConversations(params: ListQueryParams = {}): Promise<PaginatedResult<CustomerConversation>> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      return paginateAndFilter(
        db.conversations,
        params,
        (c, q) =>
          c.customerName.toLowerCase().includes(q) ||
          c.companyName.toLowerCase().includes(q) ||
          c.serviceName.toLowerCase().includes(q),
        (c) => c.status
      );
    }

    const { data } = await apiClient.get<ApiResponse<CustomerConversation[]>>(
      '/admin/conversations',
      { params }
    );
    return {
      items: data.data,
      meta: data.meta ?? { page: 1, pageSize: 10, totalItems: data.data.length, totalPages: 1 },
    };
  },

  async getAllServicesAdmin(): Promise<CorporateService[]> {
    if (env.useMockApi) {
      await mockDelay(200);
      return readMockDb().services;
    }
    const { data } = await apiClient.get<ApiResponse<CorporateService[]>>('/admin/services');
    return data.data;
  },

  async saveServiceAdmin(service: CorporateService): Promise<CorporateService> {
    if (!env.enableAdminServiceManagement) {
      throw new ApiClientError({
        message: 'Service catalog editing is disabled by configuration.',
        code: 'FEATURE_DISABLED',
        statusCode: 403,
      });
    }
    if (env.useMockApi) {
      await mockDelay(320);
      const db = readMockDb();
      const idx = db.services.findIndex((s) => s.id === service.id);
      if (idx >= 0) {
        db.services[idx] = service;
      } else {
        db.services.unshift(service);
      }
      writeMockDb(db);
      return service;
    }
    const { data } = await apiClient.post<ApiResponse<CorporateService>>('/admin/services', service);
    return data.data;
  },

  async toggleServiceActive(serviceId: string, isActive: boolean): Promise<CorporateService> {
    if (env.useMockApi) {
      await mockDelay(220);
      const db = readMockDb();
      const target = db.services.find((s) => s.id === serviceId);
      if (!target) {
        throw new ApiClientError({
          message: 'Service not found.',
          code: 'NOT_FOUND',
          statusCode: 404,
        });
      }
      target.isActive = isActive;
      writeMockDb(db);
      return target;
    }
    const { data } = await apiClient.patch<ApiResponse<CorporateService>>(
      `/admin/services/${serviceId}`,
      { isActive }
    );
    return data.data;
  },

  async getNotifications(): Promise<AdminNotification[]> {
    if (env.useMockApi) {
      await mockDelay(150);
      return readMockDb().notifications;
    }
    const { data } = await apiClient.get<ApiResponse<AdminNotification[]>>('/admin/notifications');
    return data.data;
  },

  async markAllNotificationsRead(): Promise<void> {
    if (env.useMockApi) {
      const db = readMockDb();
      db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
      writeMockDb(db);
      return;
    }
    await apiClient.post('/admin/notifications/mark-read');
  },
};
