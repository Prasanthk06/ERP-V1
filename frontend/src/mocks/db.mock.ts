import { MOCK_SERVICES } from './services.mock';
import {
  MOCK_CONVERSATIONS,
  MOCK_CUSTOMERS,
  MOCK_NOTIFICATIONS,
  MOCK_ONBOARDING_SESSIONS,
  MOCK_ORDERS,
  MOCK_PAYMENTS,
} from './crm.mock';
import type {
  AdminNotification,
  CorporateService,
  CustomerConversation,
  CustomerRecord,
  OnboardingSession,
  OrderRecord,
  PaymentStatus,
  PaymentTransaction,
} from '@/types/domain.types';

const STORAGE_KEY = 'lins_corp_mock_db_v1';

export interface MockDatabaseState {
  services: CorporateService[];
  customers: CustomerRecord[];
  orders: OrderRecord[];
  payments: PaymentTransaction[];
  onboardingSessions: OnboardingSession[];
  conversations: CustomerConversation[];
  notifications: AdminNotification[];
}

function getInitialState(): MockDatabaseState {
  return {
    services: structuredClone(MOCK_SERVICES),
    customers: structuredClone(MOCK_CUSTOMERS),
    orders: structuredClone(MOCK_ORDERS),
    payments: structuredClone(MOCK_PAYMENTS),
    onboardingSessions: structuredClone(MOCK_ONBOARDING_SESSIONS),
    conversations: structuredClone(MOCK_CONVERSATIONS),
    notifications: structuredClone(MOCK_NOTIFICATIONS),
  };
}

export function readMockDb(): MockDatabaseState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as MockDatabaseState;
  } catch {
    return getInitialState();
  }
}

export function writeMockDb(next: MockDatabaseState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted browser modes
  }
}

export function updateMockOrderPaymentStatus(
  orderId: string,
  status: PaymentStatus
): OrderRecord | undefined {
  const db = readMockDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return undefined;
  order.paymentStatus = status;
  order.updatedAt = new Date().toISOString();

  const payment = db.payments.find((p) => p.orderId === orderId);
  if (payment) {
    payment.status = status;
    payment.paidAt = new Date().toISOString();
  }

  const customer = db.customers.find((c) => c.id === order.customerId);
  if (customer) {
    customer.latestPaymentStatus = status;
  }

  writeMockDb(db);
  return order;
}

export function resetMockDb(): void {
  const initial = getInitialState();
  writeMockDb(initial);
}
