import { env } from '@/config/env';
import { readMockDb, writeMockDb } from '@/mocks/db.mock';
import type { ApiResponse } from '@/types/api.types';
import type {
  CheckoutCustomerPayload,
  ContactEnquiryPayload,
  ContactEnquiryResponse,
  CorporateService,
  CustomerRecord,
} from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';

export const customerService = {
  async getServices(): Promise<CorporateService[]> {
    if (env.useMockApi) {
      await mockDelay(250);
      return readMockDb().services.filter((svc) => svc.isActive);
    }
    const { data } = await apiClient.get<ApiResponse<CorporateService[]>>('/services');
    return data.data;
  },

  async getServiceById(serviceId: string): Promise<CorporateService> {
    if (env.useMockApi) {
      await mockDelay(180);
      const found = readMockDb().services.find((s) => s.id === serviceId);
      if (!found) {
        throw new ApiClientError({
          message: 'Requested corporate service could not be located.',
          code: 'SERVICE_NOT_FOUND',
          statusCode: 404,
        });
      }
      return found;
    }
    const { data } = await apiClient.get<ApiResponse<CorporateService>>(`/services/${serviceId}`);
    return data.data;
  },

  async createCustomer(payload: CheckoutCustomerPayload): Promise<CustomerRecord> {
    if (env.useMockApi) {
      await mockDelay(250);
      const db = readMockDb();
      const existing = db.customers.find(
        (c) => c.email.toLowerCase() === payload.email.toLowerCase()
      );
      if (existing) {
        return existing;
      }
      const created: CustomerRecord = {
        id: `cust-${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        companyName: payload.companyName,
        createdAt: new Date().toISOString(),
        totalOrders: 0,
        totalSpent: 0,
        currency: 'USD',
        onboardingStatus: 'not_started',
        latestPaymentStatus: 'order_creation',
        purchasedServiceIds: [],
      };
      db.customers.unshift(created);
      writeMockDb(db);
      return created;
    }

    const { data } = await apiClient.post<ApiResponse<CustomerRecord>>('/customers', payload);
    return data.data;
  },

  async submitContactEnquiry(payload: ContactEnquiryPayload): Promise<ContactEnquiryResponse> {
    if (env.useMockApi) {
      await mockDelay(500);
      return {
        referenceId: `ENQ-DEMO-${Math.floor(100000 + Math.random() * 900000)}`,
        receivedAt: new Date().toISOString(),
        status: 'received',
      };
    }

    const { data } = await apiClient.post<ApiResponse<ContactEnquiryResponse>>(
      '/contact/enquiries',
      payload
    );
    return data.data;
  },
};
