import { env } from '@/config/env';
import { readMockDb, updateMockOrderPaymentStatus, writeMockDb } from '@/mocks/db.mock';
import type { ApiResponse } from '@/types/api.types';
import type {
  CreateOrderPayload,
  OrderQuoteSummary,
  OrderRecord,
  PaymentStatus,
} from '@/types/domain.types';
import { apiClient, ApiClientError, mockDelay } from './api';
import { customerService } from './customer.service';

export interface VerifiedPaymentStatusResponse {
  orderId: string;
  orderNumber: string;
  serviceId: string;
  serviceName: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  companyName: string;
  paymentProvider: OrderRecord['paymentProvider'];
  paymentStatus: PaymentStatus;
  subtotal?: number;
  taxAmount?: number;
  finalPayableAmount: number;
  currency: string;
  createdAt?: string;
  verifiedAt: string;
  onboardingSessionId?: string;
  failureReason?: string;
}

export const paymentService = {
  async createOrder(payload: CreateOrderPayload): Promise<OrderQuoteSummary> {
    if (env.useMockApi) {
      await mockDelay(450);
      const db = readMockDb();
      const service = db.services.find((s) => s.id === payload.serviceId);
      if (!service) {
        throw new ApiClientError({
          message: 'Selected corporate service does not exist.',
          code: 'INVALID_SERVICE',
          statusCode: 400,
        });
      }
      const customer = await customerService.createCustomer(payload.customer);
      const refreshedDb = readMockDb();
      const subtotal = service.pricing.amount ?? 1500;
      const taxRatePercent = 8;
      const taxAmount = Math.round(subtotal * (taxRatePercent / 100));
      const finalPayableAmount = subtotal + taxAmount;
      const orderId = `ord-${Date.now()}`;
      const orderNumber = `LSC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const newOrder: OrderRecord = {
        id: orderId,
        orderNumber,
        customerId: customer.id,
        customerName: customer.fullName,
        customerEmail: customer.email,
        companyName: customer.companyName,
        serviceId: service.id,
        serviceName: service.name,
        subtotal,
        taxAmount,
        finalPayableAmount,
        currency: service.pricing.currency,
        paymentProvider: payload.paymentProvider,
        paymentStatus: 'order_creation',
        onboardingStatus: 'not_started',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      refreshedDb.orders.unshift(newOrder);
      refreshedDb.payments.unshift({
        id: `pay-${Date.now()}`,
        transactionId: `TXN-DEMO-${Math.floor(10000 + Math.random() * 90000)}`,
        orderId,
        orderNumber,
        customerId: customer.id,
        customerName: customer.fullName,
        customerEmail: customer.email,
        serviceName: service.name,
        amount: finalPayableAmount,
        currency: service.pricing.currency,
        provider: payload.paymentProvider,
        status: 'order_creation',
        paidAt: new Date().toISOString(),
        refundSupportedByBackend: false,
      });

      const targetCustomer = refreshedDb.customers.find((c) => c.id === customer.id);
      if (targetCustomer) {
        targetCustomer.totalOrders += 1;
        targetCustomer.totalSpent += finalPayableAmount;
        if (!targetCustomer.purchasedServiceIds.includes(service.id)) {
          targetCustomer.purchasedServiceIds.push(service.id);
        }
      }

      writeMockDb(refreshedDb);

      return {
        orderId,
        orderNumber,
        serviceId: service.id,
        serviceName: service.name,
        subtotal,
        taxRatePercent,
        taxAmount,
        finalPayableAmount,
        currency: service.pricing.currency,
        paymentStatus: 'order_creation',
        isMockMode: true,
      };
    }

    const { data } = await apiClient.post<ApiResponse<OrderQuoteSummary>>(
      '/checkout/create-order',
      payload
    );
    return data.data;
  },

  async captureOrder(orderId: string, simulatedMockOutcome?: PaymentStatus): Promise<VerifiedPaymentStatusResponse> {
    if (env.useMockApi) {
      await mockDelay(650);
      if (simulatedMockOutcome === 'network_failure') {
        throw new ApiClientError({
          message: 'Payment gateway response timed out. Verify status before retrying.',
          code: 'NETWORK_ERROR',
          isNetworkError: true,
        });
      }
      const nextStatus: PaymentStatus = simulatedMockOutcome ?? 'payment_successful';
      const order = updateMockOrderPaymentStatus(orderId, nextStatus);
      if (!order) {
        throw new ApiClientError({
          message: 'Order reference was not found.',
          code: 'ORDER_NOT_FOUND',
          statusCode: 404,
        });
      }
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        serviceId: order.serviceId,
        serviceName: order.serviceName,
        customerId: order.customerId,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        companyName: order.companyName,
        paymentProvider: order.paymentProvider,
        paymentStatus: order.paymentStatus,
        subtotal: order.subtotal,
        taxAmount: order.taxAmount,
        finalPayableAmount: order.finalPayableAmount,
        currency: order.currency,
        createdAt: order.createdAt,
        verifiedAt: new Date().toISOString(),
        onboardingSessionId: order.onboardingSessionId,
      };
    }

    const { data } = await apiClient.post<ApiResponse<VerifiedPaymentStatusResponse>>(
      '/checkout/capture-order',
      { orderId }
    );
    return data.data;
  },

  async getVerifiedPaymentStatus(orderId: string): Promise<VerifiedPaymentStatusResponse> {
    if (env.useMockApi) {
      await mockDelay(350);
      const db = readMockDb();
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new ApiClientError({
          message: 'Order verification record could not be located.',
          code: 'ORDER_NOT_FOUND',
          statusCode: 404,
        });
      }
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        serviceId: order.serviceId,
        serviceName: order.serviceName,
        customerId: order.customerId,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        companyName: order.companyName,
        paymentProvider: order.paymentProvider,
        paymentStatus: order.paymentStatus,
        subtotal: order.subtotal,
        taxAmount: order.taxAmount,
        finalPayableAmount: order.finalPayableAmount,
        currency: order.currency,
        createdAt: order.createdAt,
        verifiedAt: order.updatedAt,
        onboardingSessionId: order.onboardingSessionId,
      };
    }

    const { data } = await apiClient.get<ApiResponse<VerifiedPaymentStatusResponse>>(
      `/checkout/status/${orderId}`
    );
    return data.data;
  },

  async getOrder(orderId: string): Promise<OrderRecord> {
    if (env.useMockApi) {
      await mockDelay(250);
      const order = readMockDb().orders.find((o) => o.id === orderId);
      if (!order) {
        throw new ApiClientError({
          message: 'Order not found.',
          code: 'ORDER_NOT_FOUND',
          statusCode: 404,
        });
      }
      return order;
    }

    const { data } = await apiClient.get<ApiResponse<OrderRecord>>(`/orders/${orderId}`);
    return data.data;
  },
};
