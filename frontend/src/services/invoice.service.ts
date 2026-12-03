
import { apiClient } from './api';
import type { ApiResponse } from '@/types/api.types';

// ==================== TYPES ====================

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: string;
}

export interface CreateInvoiceInput {
  supportSessionId: string;
  currency: 'USD' | 'EUR' | 'GBP';
  items: InvoiceItemInput[];
  taxAmount: string;
  discount: string;
  notes?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  subtotal: string;
  taxAmount: string;
  discount: string;
  totalAmount: string;
  paymentUrl: string | null;
  notes?: string | null;
  createdAt: string;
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
  totalAmount: string;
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
    id: string
  ): Promise<PublishedInvoice> {

    const { data } = await apiClient.post<
      ApiResponse<PublishedInvoice>
    >(`/invoices/${id}/publish`);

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

};
