
import { apiClient } from './api';
import type { ApiResponse } from '@/types/api.types';

// ==================== TYPES ====================

export type BillingCountry = 'US' | 'CA';

export type BillingCurrency = 'USD' | 'CAD';

export type InvoiceSource =
  | 'SUPPORT_SESSION'
  | 'DIRECT_CALL';

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: string;
}

// ==================== COMMON INVOICE INPUT ====================

export interface CommonInvoiceInput {
  billingCountry: BillingCountry;
  currency: BillingCurrency;
  items: InvoiceItemInput[];
  taxAmount: string;
  discount: string;
  notes?: string;
  paymentValidityMinutes?: number;
}

// ==================== SESSION INVOICE ====================

export interface CreateInvoiceInput
  extends CommonInvoiceInput {

  supportSessionId: string;

}

// ==================== STANDALONE INVOICE ====================

export interface CreateStandaloneInvoiceInput
  extends CommonInvoiceInput {

  customerId: string;

  serviceDiagnosis: string;

}

// ==================== CUSTOMER ====================

export interface InvoiceCustomer {

  id?: string;

  customerNumber: number | null;

  name: string | null;

  email?: string | null;

  phone?: string | null;

}

// ==================== INVOICE ====================

export interface Invoice {

  id: string;

  invoiceNumber: string;

  status: string;

  source?: InvoiceSource;

  customerId?: string | null;

  supportSessionId?: string | null;

  createdById?: string | null;

  billingCountry: BillingCountry | null;

  currency: string;

  subtotal: string;

  taxAmount: string;

  discount: string;

  totalAmount: string;

  paymentUrl: string | null;

  notes?: string | null;

  serviceDiagnosis?: string | null;

  createdAt: string;

  sentAt?: string | null;

  paidAt?: string | null;

  dueDate?: string | null;

  paymentValidityMinutes?: number;

  publicTokenExpiresAt?: string | null;

  publicTokenRevokedAt?: string | null;

  paymentAvailable?: boolean;

  paymentExpired?: boolean;

  customer?: InvoiceCustomer | null;

  items: {

    description: string;

    quantity: number;

    unitPrice: string;

    amount: string;

  }[];

}

// ==================== PUBLISHED INVOICE ====================

export interface PublishedInvoice {

  invoiceId: string;

  invoiceNumber: string;

  invoiceUrl: string;

  publicToken: string;

  totalAmount: string;

  billingCountry: BillingCountry | null;

  currency: string;

  source?: InvoiceSource;

  paymentUrl: string | null;

  paymentAvailable: boolean;

  paymentValidityMinutes?: number;

  expiresAt?: string;

  publicTokenExpiresAt?: string;

  serverTime?: string;

  emailStatus?: string;

  emailRecipient?: string | null;

  status: string;

}

// ==================== PUBLIC INVOICE ====================

export interface PublicInvoice
  extends Omit<Invoice, 'id'> {

  paymentAvailable: boolean;

  expiresAt?: string | null;

  serverTime?: string;

  remainingSeconds?: number;

  supportSession: {

    category: string | null;

    diagnosis: string | null;

    customer: InvoiceCustomer;

  } | null;

}

// ==================== CUSTOMER INVOICE HISTORY ====================

export interface CustomerInvoiceSummary {

  id: string;

  invoiceNumber: string;

  source: InvoiceSource;

  status: string;

  currency: string;

  billingCountry: BillingCountry | null;

  totalAmount: string;

  paymentValidityMinutes: number;

  publicTokenExpiresAt: string | null;

  publicTokenRevokedAt: string | null;

  paymentAvailable: boolean;

  paymentExpired: boolean;

  createdAt: string;

  sentAt: string | null;

  paidAt: string | null;

}

// ==================== PAYPAL TYPES ====================

export interface PayPalCheckout {

  paypalOrderId: string;

  approvalUrl: string | null;

  requiresCapture: boolean;

}

export interface PayPalCaptureResult {

  invoiceStatus: string;

  paymentStatus: string;

  emailStatus?: string;

}

export interface PayPalCardClientToken {

  clientToken: string;

  expiresIn: number;

  currency: BillingCurrency;

  billingCountry: BillingCountry;

}

// ==================== API SERVICE ====================

export const invoiceService = {

  async saveDiagnosis(
    sessionId: string,
    diagnosis: string
  ) {

    const { data } = await apiClient.patch(
      `/agent/diagnosis/${sessionId}`,
      { diagnosis }
    );

    return data.data;

  },

  async getSessionDetails(sessionId: string) {

    const { data } = await apiClient.get<
      ApiResponse<{
        diagnosis: string | null;
        invoices: Invoice[];
      }>
    >(`/agent/sessions/${sessionId}`);

    return data.data;

  },

  // ==================== CREATE SESSION INVOICE ====================

  async create(
    payload: CreateInvoiceInput
  ): Promise<Invoice> {

    const { data } = await apiClient.post<
      ApiResponse<Invoice>
    >('/invoices', payload);

    return data.data;

  },

  // ==================== CREATE STANDALONE INVOICE ====================

  async createStandalone(
    payload: CreateStandaloneInvoiceInput
  ): Promise<Invoice> {

    const { data } = await apiClient.post<
      ApiResponse<Invoice>
    >('/invoices/standalone', payload);

    return data.data;

  },

  // ==================== CUSTOMER INVOICE HISTORY ====================

  async getCustomerInvoices(
    customerId: string
  ): Promise<CustomerInvoiceSummary[]> {

    const { data } = await apiClient.get<
      ApiResponse<CustomerInvoiceSummary[]>
    >(
      `/invoices/customer/${encodeURIComponent(customerId)}`
    );

    return data.data;

  },

  // ==================== GET INVOICE ====================

  async getById(id: string): Promise<Invoice> {

    const { data } = await apiClient.get<
      ApiResponse<Invoice>
    >(`/invoices/${id}`);

    return data.data;

  },

  // ==================== PUBLISH INVOICE ====================

  async publish(
    id: string
  ): Promise<PublishedInvoice> {

    const { data } = await apiClient.post<
      ApiResponse<PublishedInvoice>
    >(`/invoices/${id}/publish`);

    return data.data;

  },

  // ==================== PUBLIC INVOICE ====================

  async getPublic(
    token: string
  ): Promise<PublicInvoice> {

    const { data } = await apiClient.get<
      ApiResponse<PublicInvoice>
    >(
      `/invoices/public/${encodeURIComponent(token)}`
    );

    return data.data;

  },

  // ==================== PAYPAL CHECKOUT ====================

  async createPayPalCheckout(
    token: string
  ): Promise<PayPalCheckout> {

    const { data } = await apiClient.post<
      ApiResponse<PayPalCheckout>
    >(
      `/invoices/public/${encodeURIComponent(token)}/paypal/create`,
      {}
    );

    return data.data;

  },

  async capturePayPalPayment(
    token: string
  ): Promise<PayPalCaptureResult> {

    const { data } = await apiClient.post<
      ApiResponse<PayPalCaptureResult>
    >(
      `/invoices/public/${encodeURIComponent(token)}/paypal/capture`,
      {}
    );

    return data.data;

  },

  // ==================== CARD CLIENT TOKEN ====================

  async getCardClientToken(
    token: string
  ): Promise<PayPalCardClientToken> {

    const { data } = await apiClient.post<
      ApiResponse<PayPalCardClientToken>
    >(
      `/invoices/public/${encodeURIComponent(token)}/card/client-token`,
      {}
    );

    return data.data;

  },

  // ==================== CARD CHECKOUT ====================

  async createCardCheckout(
    token: string
  ): Promise<PayPalCheckout> {

    const { data } = await apiClient.post<
      ApiResponse<PayPalCheckout>
    >(
      `/invoices/public/${encodeURIComponent(token)}/card/create`,
      {}
    );

    return data.data;

  },

  async captureCardPayment(
    token: string
  ): Promise<PayPalCaptureResult> {

    const { data } = await apiClient.post<
      ApiResponse<PayPalCaptureResult>
    >(
      `/invoices/public/${encodeURIComponent(token)}/card/capture`,
      {}
    );

    return data.data;

  },

};
