
import { apiClient } from './api';
import type { ApiResponse } from '@/types/api.types';

// ==================== TYPES ====================

export type BillingCountry = 'US' | 'CA';

export type BillingCurrency = 'USD' | 'CAD';

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: string;
}

export type DurationUnit = 'HOURS' | 'DAYS' | 'MONTHS';

export interface InvoiceExpiry {
  value: number;
  unit: 'MINUTES' | DurationUnit;
}

export interface CreateInvoiceInput {
  supportSessionId?: string;
  customerId?: string;
  billingCountry: BillingCountry;
  currency: BillingCurrency;
  items: InvoiceItemInput[];
  taxAmount: string;
  discount: string;
  technicalIssue?: string;
  resolutionSummary?: string;
  durationValue?: number;
  durationUnit?: DurationUnit;
  notes?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  billingCountry: BillingCountry | null;
  currency: string;
  subtotal: string;
  taxAmount: string;
  discount: string;
  totalAmount: string;
  paymentUrl: string | null;
  notes?: string | null;
  createdAt: string;
  paidAt?: string | null;
  dueDate?: string | null;

  items: {
    description: string;
    quantity: number;
    unitPrice: string;
    amount: string;
  }[];
}

export interface PublishedInvoice {
  invoiceId: string;
  invoiceNumber: string;
  invoiceUrl: string;
  publicToken: string;
  dueDate?: string | null;
  totalAmount: string;
  billingCountry: BillingCountry | null;
  currency: string;
  paymentUrl: string | null;
  paymentAvailable: boolean;
  status: string;
}

export interface PublicInvoice
  extends Omit<Invoice, 'id'> {

  paymentAvailable: boolean;

  supportSession: {
    category: string;
    diagnosis: string;

    customer: {
      customerNumber: number;
      name: string;
    };
  };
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

  async create(
    payload: CreateInvoiceInput
  ): Promise<Invoice> {

    const { data } = await apiClient.post<
      ApiResponse<Invoice>
    >('/invoices', payload);

    return data.data;

  },

  async getById(id: string): Promise<Invoice> {

    const { data } = await apiClient.get<
      ApiResponse<Invoice>
    >(`/invoices/${id}`);

    return data.data;

  },

  async publish(
    id: string,
    expiresIn: InvoiceExpiry
  ): Promise<PublishedInvoice> {

    const { data } = await apiClient.post<
      ApiResponse<PublishedInvoice>
    >(`/invoices/${id}/publish`, { expiresIn });

    return data.data;

  },

  async getPublic(
    token: string
  ): Promise<PublicInvoice> {

    const { data } = await apiClient.get<
      ApiResponse<PublicInvoice>
    >(`/invoices/public/${encodeURIComponent(token)}`);

    return data.data;

  },

  // ==================== CREATE PAYPAL CHECKOUT ====================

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

  // ==================== CAPTURE PAYPAL PAYMENT ====================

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

  // ==================== CREATE CARD CHECKOUT ====================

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

  // ==================== CAPTURE CARD PAYMENT ====================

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

export interface PayPalCardClientToken {
  clientToken: string;
  expiresIn: number;
  currency: BillingCurrency;
  billingCountry: BillingCountry;
}