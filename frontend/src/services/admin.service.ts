import { env } from '@/config/env';
import { MOCK_DASHBOARD_METRICS } from '@/mocks/crm.mock';
import { readMockDb, writeMockDb } from '@/mocks/db.mock';
import { invoiceService } from '@/services/invoice.service';
import { customerService } from '@/services/customer.service';
import type { ApiResponse, ListQueryParams, PaginationMeta } from '@/types/api.types';
import type {
  AdminDashboardMetrics,
  AdminNotification,
  ConversationStatus,
  CorporateService,
  CustomerConversation,
  CustomerRecord,
  OnboardingSession,
  OrderRecord,
  PaymentStatus,
  PaymentTransaction,
} from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';
import { useAppStore } from '@/store/useAppStore';

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

interface BackendAgentSession {
  id: string;
  status: string;
  category: string;
  issue: string;
  mode: string;
  diagnosis?: string | null;
  assignedAt?: string | null;
  closedAt?: string | null;
  createdAt: string;
  customer: {
    id?: string;
    customerNumber: number;
    name?: string;
    email?: string;
    phone?: string;
  };
}

interface BackendInvoiceRecord {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  subtotal: string | number;
  taxAmount: string | number;
  discount?: string | number;
  totalAmount: string | number;
  source?: string;
  supportSessionId?: string | null;
  customerId?: string | null;
  customer?: BackendAgentSession['customer'] | null;
  supportSession?: BackendAgentSession | null;
  items?: Array<{ description: string }>;
  paymentUrl?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

const READ_NOTIF_STORAGE_KEY = 'lins_agent_read_notifications';

function getReadNotifIds(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(READ_NOTIF_STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveReadNotifIds(ids: string[]): void {
  try {
    window.sessionStorage.setItem(READ_NOTIF_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

function mapInvoiceStatusToPaymentStatus(status: string): PaymentStatus {
  switch (status) {
    case 'PAID':
      return 'payment_successful';
    case 'PROCESSING':
      return 'payment_processing';
    case 'SENT':
      return 'payment_pending';
    case 'REFUNDED':
    case 'CANCELLED':
      return 'payment_cancelled';
    default:
      return 'order_creation';
  }
}

async function fetchAgentWorkspaceSnapshot(): Promise<{
  queue: BackendAgentSession[];
  sessions: BackendAgentSession[];
}> {

  const adminUser = useAppStore.getState().adminUser;

  const isAdmin =
    adminUser?.backendRole === 'ADMIN' ||
    adminUser?.role === 'super_admin';

  if (isAdmin) {

    const { data } = await apiClient.get<
      ApiResponse<{
        queue: BackendAgentSession[];
        sessions: BackendAgentSession[];
      }>
    >('/admin/dashboard');

    return {
      queue: data.data.queue ?? [],
      sessions: data.data.sessions ?? [],
    };

  }

  // Employees can access only assigned sessions.

  const { data } = await apiClient.get<
    ApiResponse<BackendAgentSession[]>
  >('/agent/sessions');

  return {
    queue: [],
    sessions: Array.isArray(data.data)
      ? data.data
      : [],
  };

}

function isAdministrator() {
  const user = useAppStore.getState().adminUser;
  return user?.backendRole === 'ADMIN' || user?.role === 'super_admin';
}

function uniqueInvoices<T extends { id: string }>(invoices: T[]): T[] {
  return [...new Map(invoices.map(invoice => [invoice.id, invoice])).values()];
}

async function fetchInvoiceRecords(): Promise<BackendInvoiceRecord[]> {
  if (isAdministrator()) {
    const { data } = await apiClient.get<ApiResponse<{ invoices: BackendInvoiceRecord[] }>>('/admin/orders');
    return uniqueInvoices(data.data.invoices ?? []);
  }
  // The agent endpoint scopes customers and invoices to the authenticated employee.
  const { data } = await apiClient.get<ApiResponse<Array<{
    id: string;
    invoices?: Array<{ id: string }>;
    supportSessions?: Array<{ invoices?: Array<{ id: string }> }>;
  }>>>('/agent/customers');
  const refs = uniqueInvoices(data.data.flatMap(customer => [
    ...(customer.invoices ?? []),
    ...(customer.supportSessions ?? []).flatMap(session => session.invoices ?? []),
  ]));
  const invoices = await Promise.all(refs.map(async ({ id }) => {
    const invoice = await invoiceService.getById(id);
    return invoice as unknown as BackendInvoiceRecord;
  }));
  return uniqueInvoices(invoices);
}

function invoiceCustomer(invoice: BackendInvoiceRecord) {
  return invoice.customer ?? invoice.supportSession?.customer;
}

function invoiceServiceName(invoice: BackendInvoiceRecord) {
  return invoice.items?.map(item => item.description).filter(Boolean).join(', ') ||
    (invoice.source === 'DIRECT_CALL' || !invoice.supportSessionId && !invoice.supportSession
      ? 'Direct billing' : `${invoice.supportSession?.category || 'Technical'} Support`);
}

function invoiceProvider(invoice: BackendInvoiceRecord): OrderRecord['paymentProvider'] {
  // Invoice publication alone does not establish that PayPal has been used.
  return invoice.status === 'PAID' ? 'paypal' : 'unconfirmed';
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
  async getDashboardMetrics(
    _dateRange: ListQueryParams['dateRange'] = '30d'
  ): Promise<AdminDashboardMetrics> {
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

    const { queue, sessions } = await fetchAgentWorkspaceSnapshot();
    const allInvoices = await fetchInvoiceRecords();
    const paidInvoices = allInvoices.filter((inv) => inv.status === 'PAID');
    const totalRevenue = paidInvoices.filter(inv => inv.currency === 'USD').reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

    const customers = (await this.getCustomers({ page: 1, pageSize: 5 })).items;
    const payments = (await this.getPayments({ page: 1, pageSize: 5 })).items;
    const onboarding = (await this.getOnboardingRecords({ page: 1, pageSize: 5 })).items;

    return {
      isMockData: false,
      kpis: {
        totalCustomers: (await this.getCustomers({ page: 1, pageSize: 1 })).meta.totalItems,
        totalOrders: allInvoices.length,
        totalRevenue,
        currency: 'USD',
        successfulPayments: paidInvoices.length,
        pendingPayments: allInvoices.filter(
          (inv) => inv.status === 'SENT' || inv.status === 'PROCESSING'
        ).length,
        completedOnboarding: [...queue, ...sessions].length,
        pendingOnboarding: queue.length,
      },
      revenueSeries: [],
      customerGrowthSeries: [],
      paymentDistribution: [
        { status: 'Paid', count: paidInvoices.length, color: '#059669' },
        {
          status: 'Pending',
          count: allInvoices.filter(
            (inv) => inv.status === 'SENT' || inv.status === 'PROCESSING'
          ).length,
          color: '#D97706',
        },
        {
          status: 'Draft',
          count: allInvoices.filter((inv) => inv.status === 'DRAFT').length,
          color: '#64748B',
        },
      ],
      recentTransactions: payments,
      recentCustomers: customers,
      recentOnboarding: onboarding,
    };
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

    const user = useAppStore.getState().adminUser;
    const isAdmin = user?.backendRole === 'ADMIN' || user?.role === 'super_admin';
    const portal = isAdmin ? 'admin' : user?.backendRole === 'SUPER_TECHNICIAN' ? 'super-tech' : 'agent';
    const { data } = await apiClient.get<ApiResponse<Array<{
        id: string;
        name: string | null;
        email: string | null;
        phone: string | null;
        company: string | null;
        customerNumber: number | null;
        createdAt: string;
        supportSessions: Array<{ status: string; category: string | null; invoices?: BackendInvoiceRecord[] }>;
        invoices?: BackendInvoiceRecord[];
      }>>>(`/${portal}/customers`);

    const records: CustomerRecord[] = data.data.map((customer) => {
      const invoices = uniqueInvoices([
        ...(customer.invoices ?? []),
        ...(customer.supportSessions ?? []).flatMap(session => session.invoices ?? []),
      ]).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const latest = invoices[0];
      const label = customer.customerNumber ? `Customer #${customer.customerNumber}` : 'Customer';
      const supportCases = customer.supportSessions ?? [];
      const hasHandledCase = supportCases.some((session) => ['ACTIVE', 'CLOSED'].includes(session.status));
      return {
        id: customer.id,
        fullName: customer.name || label,
        email: customer.email || '—',
        phone: customer.phone || '—',
        companyName: customer.company || label,
        createdAt: customer.createdAt,
        totalOrders: invoices.length,
        totalSpent: invoices.filter((invoice) => invoice.status === 'PAID' && invoice.currency === latest?.currency)
          .reduce((total, invoice) => total + Number(invoice.totalAmount), 0),
        currency: latest?.currency || 'USD',
        onboardingStatus: hasHandledCase ? 'completed' : supportCases.length ? 'in_progress' : 'not_started',
        latestPaymentStatus: latest ? mapInvoiceStatusToPaymentStatus(latest.status) : 'order_creation',
        purchasedServiceIds: [...new Set(supportCases.flatMap((session) => session.category ? [session.category] : []))],
      };
    });

    return paginateAndFilter(records, params,
      (customer, search) => [customer.fullName, customer.email, customer.companyName, customer.phone]
        .some((value) => value.toLowerCase().includes(search)),
      (customer) => customer.onboardingStatus
    );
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

    const invoices = await fetchInvoiceRecords();
    const orders: OrderRecord[] = invoices.map(inv => {
      const customer = invoiceCustomer(inv);
      return {
        id: inv.id,
        orderNumber: inv.invoiceNumber,
        customerId: customer?.id ?? inv.customerId ?? '',
        customerName: customer?.name || 'Customer',
        customerEmail: customer?.email || '—',
        companyName: customer?.name || 'Customer',
        serviceId: inv.supportSession?.category ?? 'DIRECT_CALL',
        serviceName: invoiceServiceName(inv),
        subtotal: Number(inv.subtotal),
        taxAmount: Number(inv.taxAmount),
        discount: Number(inv.discount ?? 0),
        finalPayableAmount: Number(inv.totalAmount),
        currency: inv.currency,
        paymentProvider: invoiceProvider(inv),
        paymentStatus: mapInvoiceStatusToPaymentStatus(inv.status),
        onboardingStatus: inv.source === 'DIRECT_CALL' ? 'not_started' : 'completed',
        onboardingSessionId: inv.supportSessionId ?? inv.supportSession?.id,
        createdAt: inv.createdAt,
        updatedAt: inv.createdAt,
      };
    });

    return paginateAndFilter(
      orders,
      params,
      (o, q) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.serviceName.toLowerCase().includes(q),
      (o) => o.paymentStatus
    );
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

    const invoices = await fetchInvoiceRecords();
    const payments: PaymentTransaction[] = invoices.map(inv => {
      const customer = invoiceCustomer(inv);
      return {
        id: inv.id,
        transactionId: inv.invoiceNumber,
        orderId: inv.id,
        orderNumber: inv.invoiceNumber,
        customerId: customer?.id ?? inv.customerId ?? '',
        customerName: customer?.name || 'Customer',
        customerEmail: customer?.email || '—',
        serviceName: invoiceServiceName(inv),
        amount: Number(inv.totalAmount),
        currency: inv.currency,
        provider: invoiceProvider(inv),
        status: mapInvoiceStatusToPaymentStatus(inv.status),
        paidAt: inv.paidAt ?? '',
        refundSupportedByBackend: false,
      };
    });

    return paginateAndFilter(
      payments,
      params,
      (p, q) =>
        p.transactionId.toLowerCase().includes(q) ||
        p.orderNumber.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q),
      (p) => p.status
    );
  },

  async getOnboardingRecords(
    params: ListQueryParams = {}
  ): Promise<PaginatedResult<OnboardingSession>> {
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

    const { queue, sessions } = await fetchAgentWorkspaceSnapshot();
    const records: OnboardingSession[] = [...queue, ...sessions].map((s) => ({
      sessionId: s.id,
      orderId: s.id,
      customerId: s.customer.id ?? `cust-${s.customer.customerNumber}`,
      customerName: s.customer.name || `Customer #${s.customer.customerNumber}`,
      companyName: `Customer #${s.customer.customerNumber}`,
      serviceId: s.category,
      serviceName: `${s.category} Support`,
      status: 'completed',
      currentQuestionIndex: 5,
      completionPercentage: 100,
      answers: [
        {
          questionId: 'q1-name',
          questionOrder: 1,
          questionPrompt: 'What is your full name?',
          answer: s.customer.name || `Customer #${s.customer.customerNumber}`,
          answeredAt: s.createdAt,
        },
        {
          questionId: 'q2-email',
          questionOrder: 2,
          questionPrompt: 'What is your email address?',
          answer: s.customer.email || 'Hidden until session accepted',
          answeredAt: s.createdAt,
        },
        {
          questionId: 'q3-phone',
          questionOrder: 3,
          questionPrompt: 'What is your contact number?',
          answer: s.customer.phone || 'Hidden until session accepted',
          answeredAt: s.createdAt,
        },
        {
          questionId: 'q4-category',
          questionOrder: 4,
          questionPrompt: 'Which service do you require assistance with?',
          answer: s.category,
          answeredAt: s.createdAt,
        },
        {
          questionId: 'q5-issue',
          questionOrder: 5,
          questionPrompt: 'Please describe the technical issue you are experiencing.',
          answer: s.issue,
          answeredAt: s.createdAt,
        },
      ],
      aiEnabled: false,
      startedAt: s.createdAt,
      completedAt: s.createdAt,
    }));

    return paginateAndFilter(
      records,
      params,
      (s, q) =>
        s.customerName.toLowerCase().includes(q) ||
        s.companyName.toLowerCase().includes(q) ||
        s.serviceName.toLowerCase().includes(q),
      (s) => s.status
    );
  },

  async getConversations(
    params: ListQueryParams = {}
  ): Promise<PaginatedResult<CustomerConversation>> {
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

    const { queue, sessions } = await fetchAgentWorkspaceSnapshot();
    const convos: CustomerConversation[] = [...queue, ...sessions].map((s) => {
      const mappedStatus: ConversationStatus =
        s.status === 'CLOSED' ? 'resolved' : s.status === 'PENDING' ? 'escalated' : 'active';
      const messages: CustomerConversation['messages'] = [
        {
          id: `${s.id}-issue`,
          role: 'user',
          content: `**Reported Issue (${s.category} • ${s.mode?.replaceAll('_', ' ') || 'SUPPORT'}):**\n\n${s.issue}`,
          timestamp: s.createdAt,
          stage: 'onboarding',
        },
      ];
      if (s.diagnosis) {
        messages.push({
          id: `${s.id}-diag`,
          role: 'assistant',
          content: `**Assigned Engineer Diagnosis:**\n\n${s.diagnosis}`,
          timestamp: s.closedAt || s.assignedAt || s.createdAt,
          stage: 'ai',
        });
      }

      return {
        id: s.id,
        sessionId: s.id,
        customerId: s.customer.id ?? `cust-${s.customer.customerNumber}`,
        customerName: s.customer.name || `Customer #${s.customer.customerNumber}`,
        companyName: `Customer #${s.customer.customerNumber}`,
        serviceName: `${s.category} Support`,
        status: mappedStatus,
        escalationRequested: s.status === 'PENDING',
        escalationReason: s.status === 'PENDING' ? 'Awaiting administrator assignment' : undefined,
        startedAt: s.createdAt,
        lastMessageAt: s.closedAt || s.assignedAt || s.createdAt,
        messages,
      };
    });

    return paginateAndFilter(
      convos,
      params,
      (c, q) =>
        c.customerName.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.serviceName.toLowerCase().includes(q),
      (c) => c.status
    );
  },

  async getAllServicesAdmin(): Promise<CorporateService[]> {
    if (env.useMockApi) {
      await mockDelay(200);
      return readMockDb().services;
    }
    return customerService.getServices();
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
    const { data } = await apiClient.post<ApiResponse<CorporateService>>('/services', service);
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
      `/services/${serviceId}`,
      { active: isActive }
    );
    return data.data;
  },

  async getNotifications(): Promise<AdminNotification[]> {
    if (env.useMockApi) {
      await mockDelay(150);
      return readMockDb().notifications;
    }
    const { queue } = await fetchAgentWorkspaceSnapshot();
    const readIds = getReadNotifIds();
    return queue.map((item) => ({
      id: item.id,
      category: 'escalation' as const,
      title: `Pending ${item.category} Request (#${item.customer.customerNumber})`,
      description: `${item.mode?.replaceAll('_', ' ') || 'SUPPORT'} — ${item.issue.slice(0, 90)}`,
      createdAt: item.createdAt,
      read: readIds.has(item.id),
    }));
  },

  async markAllNotificationsRead(): Promise<void> {
    if (env.useMockApi) {
      const db = readMockDb();
      db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
      writeMockDb(db);
      return;
    }
    const { queue } = await fetchAgentWorkspaceSnapshot();
    saveReadNotifIds(queue.map((q) => q.id));
  },
};

