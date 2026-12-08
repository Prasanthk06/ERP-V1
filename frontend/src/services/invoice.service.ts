
import { apiClient } from './api';
import type { ApiResponse } from '@/types/api.types';

// ==================== TYPES ====================

export type BillingCountry = 'US' | 'CA';

export type BillingCurrency = 'USD' | 'CAD';

export type InvoiceSource =
  | 'SUPPORT_SESSION'
  | 'DIRECT_CALL';

export type DurationUnit =
  | 'HOURS'
  | 'DAYS'
  | 'MONTHS';

export interface InvoiceExpiry {
  value: number;
  unit: 'MINUTES' | DurationUnit;
}

// ==================== INVOICE ITEM ====================

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: string;
}

export interface InvoiceItem {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: string;
  amount: string;
}

// ==================== COMMON INVOICE INPUT ====================

export interface CommonInvoiceInput {

  billingCountry: BillingCountry;

  currency: BillingCurrency;

  items: InvoiceItemInput[];

  taxAmount: string;

  discount: string;

  technicalIssue?: string;

  resolutionSummary?: string;

  durationValue?: number;

  durationUnit?: DurationUnit | 'MINUTES';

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

  company?: string | null;

}

// ==================== STAFF ====================

export interface InvoiceStaff {

  id: string;

  name: string;

  role?: string;

}

// ==================== SUPPORT SESSION ====================

export interface InvoiceSupportSession {

  id?: string;

  category: string | null;

  issue?: string | null;

  diagnosis: string | null;

  status?: string;

  customer: InvoiceCustomer;

  agent?: InvoiceStaff | null;

  superTechnician?: InvoiceStaff | null;

  closedBy?: InvoiceStaff | null;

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

  technicalIssue?: string | null;

  resolutionSummary?: string | null;

  durationValue?: number | null;

  durationUnit?: DurationUnit | 'MINUTES' | null;

  createdAt: string;

  updatedAt?: string;

  sentAt?: string | null;

  paidAt?: string | null;

  dueDate?: string | null;

  expiresAt?: string | null;

  paymentValidityMinutes?: number;

  publicTokenExpiresAt?: string | null;

  publicTokenRevokedAt?: string | null;

  renewalRequestedAt?: string | null;
  renewalSlackStatus?: 'PENDING' | 'SENT' | 'FAILED' | null;

  paymentAvailable?: boolean;

  paymentExpired?: boolean;

  customer?: InvoiceCustomer | null;

  createdBy?: InvoiceStaff | null;

  supportSession?: InvoiceSupportSession | null;

  items: InvoiceItem[];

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

  paymentExpired?: boolean;

  paymentValidityMinutes?: number;

  dueDate?: string | null;

  expiresAt?: string;

  publicTokenExpiresAt?: string;

  sentAt?: string | null;

  serverTime?: string;

  emailStatus?: string;

  emailRecipient?: string | null;

  status: string;

}

// ==================== PUBLIC INVOICE ====================

export interface PublicInvoice
  extends Omit<Invoice, 'id'> {

  paymentAvailable: boolean;

  paymentExpired?: boolean;

  expiresAt?: string | null;

  serverTime?: string;

  remainingSeconds?: number;

  supportSession: InvoiceSupportSession | null;

}

// ==================== CUSTOMER INVOICE HISTORY ====================

export interface CustomerInvoiceSummary {

  id: string;

  invoiceNumber: string;

  source: InvoiceSource;

  status: string;

  customerId?: string | null;

  supportSessionId?: string | null;

  createdById?: string | null;

  currency: string;

  billingCountry: BillingCountry | null;

  totalAmount: string;

  paymentValidityMinutes: number;

  publicTokenExpiresAt: string | null;

  publicTokenRevokedAt: string | null;

  paymentAvailable: boolean;

  paymentExpired: boolean;

  paymentUrl?: string | null;

  dueDate?: string | null;

  expiresAt?: string | null;

  createdAt: string;

  sentAt: string | null;

  paidAt: string | null;

}

// ==================== SESSION DETAILS ====================

export interface InvoiceSessionDetails {

  id?: string;

  status?: string;

  category?: string | null;

  issue?: string | null;

  diagnosis: string | null;

  customer?: InvoiceCustomer;

  invoices: Invoice[];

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

  // ==================== SAVE DIAGNOSIS ====================

  async saveDiagnosis(
    sessionId: string,
    diagnosis: string
  ) {

    const { data } = await apiClient.patch(

      `/agent/diagnosis/${encodeURIComponent(sessionId)}`,

      { diagnosis }

    );

    return data.data;

  },

  // ==================== GET SESSION DETAILS ====================

  async getSessionDetails(
    sessionId: string
  ): Promise<InvoiceSessionDetails> {

    const { data } = await apiClient.get<
      ApiResponse<InvoiceSessionDetails>
    >(

      `/agent/sessions/${encodeURIComponent(sessionId)}`

    );

    return data.data;

  },

  // ==================== CREATE SESSION INVOICE ====================

  async create(
    payload: CreateInvoiceInput
  ): Promise<Invoice> {

    const { data } = await apiClient.post<
      ApiResponse<Invoice>
    >(

      '/invoices',

      payload

    );

    return data.data;

  },

  // ==================== CREATE STANDALONE INVOICE ====================

  async createStandalone(
    payload: CreateStandaloneInvoiceInput
  ): Promise<Invoice> {

    const { data } = await apiClient.post<
      ApiResponse<Invoice>
    >(

      '/invoices/standalone',

      payload

    );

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

  async getById(
    id: string
  ): Promise<Invoice> {

    const { data } = await apiClient.get<
      ApiResponse<Invoice>
    >(

      `/invoices/${encodeURIComponent(id)}`

    );

    return data.data;

  },

  // ==================== PUBLISH INVOICE ====================

  async publish(

    id: string,

    expiresIn?: InvoiceExpiry

  ): Promise<PublishedInvoice> {

    const payload = expiresIn

      ? { expiresIn }

      : {};

    const { data } = await apiClient.post<
      ApiResponse<PublishedInvoice>
    >(

      `/invoices/${encodeURIComponent(id)}/publish`,

      payload

    );

    return data.data;

  },

  // ==================== GET PUBLIC INVOICE ====================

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

  async getRenewalStatus(token: string): Promise<{ status: 'EXPIRED' | 'UNAVAILABLE'; requested: boolean }> {
    const { data } = await apiClient.get<ApiResponse<{ status: 'EXPIRED' | 'UNAVAILABLE'; requested: boolean }>>(
      `/invoices/public/${encodeURIComponent(token)}/renewal-status`
    );
    return data.data;
  },

  async requestRenewal(token: string): Promise<{ requested: boolean }> {
    const { data } = await apiClient.post<ApiResponse<{ requested: boolean }>>(
      `/invoices/public/${encodeURIComponent(token)}/request-renewal`, {}
    );
    return data.data;
  },

  async reissue(id: string, expiresIn: InvoiceExpiry): Promise<PublishedInvoice> {
    const { data } = await apiClient.post<ApiResponse<PublishedInvoice>>(
      `/invoices/${encodeURIComponent(id)}/reissue`, { expiresIn }
    );
    return data.data;
  },

  // ==================== PAYPAL WALLET CHECKOUT ====================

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

  // ==================== PAYPAL WALLET CAPTURE ====================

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

  // ==================== CARD PAYMENT CAPTURE ====================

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
