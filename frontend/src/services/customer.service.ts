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

interface BackendService {
  id: string;
  slug: string;
  name: string;
  description: string;
  category?: string;
  price: string | number | null;
  currency: string;
  active: boolean;
  specifications?: {
    keyFeatures?: string[];
    inclusions?: string[];
  } | null;
}

const mapBackendService = (
  service: BackendService
): CorporateService => {

  const category = service.category ?? 'Technical Support';

  const icons: Record<string, CorporateService['iconName']> = {
    PRINTER: 'briefcase',
    SERVER: 'layers',
    WIFI: 'workflow',
  };

  return {
    id: service.id,

    slug: service.slug,

    name: service.name,

    category,

    iconName: icons[category] ?? 'briefcase',

    shortDescription: service.description ?? '',

    detailedDescription: service.description ?? '',

    keyFeatures: Array.isArray(
      service.specifications?.keyFeatures
    )
      ? service.specifications.keyFeatures
      : [],

    inclusions: Array.isArray(
      service.specifications?.inclusions
    )
      ? service.specifications.inclusions
      : [],

    pricing: {
      amount: null,
      currency: service.currency ?? 'USD',
      billingLabel: 'Based on technical diagnosis',
      isPlaceholder: false,
    },

    estimatedTimeline: 'Based on service requirements',

    isPlaceholder: false,

    isActive: service.active,
  };
};

export const customerService = {
  async getServices(): Promise<CorporateService[]> {

  if (env.useMockApi) {
    await mockDelay(250);

    return readMockDb().services.filter(
      (svc) => svc.isActive
    );
  }

  const { data } = await apiClient.get<
    ApiResponse<BackendService[]>
  >('/services');

  return data.data
    .map(mapBackendService)
    .filter(service => service.isActive);

  },

  async getServiceById(
    serviceId: string
  ): Promise<CorporateService> {

  if (env.useMockApi) {

    await mockDelay(180);

    const found = readMockDb().services.find(
      (s) => s.id === serviceId
    );

    if (!found) {
      throw new ApiClientError({
        message: 'Service not found.',
        code: 'SERVICE_NOT_FOUND',
        statusCode: 404,
      });
    }

    return found;
  }

  const { data } = await apiClient.get<
    ApiResponse<BackendService>
  >(`/services/${serviceId}`);

  return mapBackendService(data.data);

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
