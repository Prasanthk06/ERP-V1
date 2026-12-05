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

interface ServiceCatalogDefault {
  iconName: CorporateService['iconName'];
  shortDescription: string;
  detailedDescription: string;
  keyFeatures: string[];
  inclusions: string[];
  billingLabel: string;
  estimatedTimeline: string;
}

const SERVICE_CATALOG_DEFAULTS: Record<string, ServiceCatalogDefault> = {
  PRINTER: {
    iconName: 'briefcase',
    shortDescription:
      'End-to-end enterprise printer fleet diagnostics, print spooler recovery, driver provisioning, and static IP/VLAN routing with zero upfront payment.',
    detailedDescription:
      'Comprehensive technical support for shared office multifunction printers, cloud/on-prem print servers, and workstation queues. A specialist engineer inspects spooler locks, port 9100/IPP bindings, universal driver conflicts across Windows/macOS, and TLS print policies in a live guided session before any invoice is finalized.',
    keyFeatures: [
      'Print spooler, stalled queue & TCP/IP port 9100 / IPP recovery',
      'Universal PCL/PS driver rollout & GPO printer mapping across endpoints',
      'Static IP reservation, subnet/VLAN routing & SMB scan-to-folder setup',
      'Firmware verification, duplex/tray calibration & error code isolation',
      'Live test-page verification across workstations with documented resolution',
    ],
    inclusions: [
      'Direct 1-on-1 live audio session with a printer infrastructure engineer',
      'Five-question pre-triage context handoff prior to connection',
      'Transparent post-diagnosis quote approved before invoicing',
      'Secure PayPal or corporate checkout with automated email receipt',
    ],
    billingLabel: 'Invoiced only after live diagnosis',
    estimatedTimeline: 'Same-Day Live Triage',
  },
  SERVER: {
    iconName: 'layers',
    shortDescription:
      'Production server triage for Linux/Windows hosts, database connectivity, reverse proxies, resource bottlenecks, and permission hardening.',
    detailedDescription:
      'Dedicated engineer diagnostics for virtual machines, application runtimes, containerized workloads, and database instances. We isolate daemon crashes, disk I/O or memory pressure, Nginx/reverse-proxy 502/504 faults, SSL certificate expiry, and firewall or RBAC permission regressions without upfront fees.',
    keyFeatures: [
      'Linux systemd / Windows Service daemon recovery & crash-log audit',
      'Database connectivity, connection pool & migration lock diagnostics',
      'CPU, memory & disk I/O profiling to clear production bottlenecks',
      'Nginx/Apache reverse-proxy routing, SSL/TLS renewal & firewall checks',
      'Post-remediation health probe and written root-cause summary',
    ],
    inclusions: [
      'Direct 1-on-1 live session with a senior systems & runtime specialist',
      'Structured stack/environment capture via five-question onboarding',
      'Zero upfront fee — itemized invoice raised only after diagnosis',
      'Recorded invoice history and verified email payment confirmation',
    ],
    billingLabel: 'Invoiced only after live diagnosis',
    estimatedTimeline: 'Priority Engineer Triage',
  },
  WIFI: {
    iconName: 'workflow',
    shortDescription:
      'Corporate Wi-Fi stability optimization, AP roaming calibration, DHCP/DNS troubleshooting, VLAN segmentation, and throughput diagnostics.',
    detailedDescription:
      'Targeted wireless and local-network remediation for offices experiencing intermittent drops, slow roaming between access points, DHCP lease exhaustion, DNS timeouts, or VLAN isolation faults. Our network engineer audits signal overlap, switch uplinks, gateway latency, and WPA2/WPA3 enterprise authentication live.',
    keyFeatures: [
      'Access point channel overlap, band-steering & roaming drop resolution',
      'DHCP scope exhaustion, DNS lookup delay & gateway packet-loss audit',
      'Corporate vs. guest VLAN tagging, captive portal & ACL verification',
      'Switch uplink negotiation, MTU sizing & throughput speed validation',
      'End-to-end client reconnect verification & stability recommendations',
    ],
    inclusions: [
      'Direct 1-on-1 live session with a corporate network diagnostics engineer',
      'Pre-session topology and symptom intake handoff',
      'Zero upfront charge — billed solely on diagnosed remediation scope',
      'Itemized PayPal / invoice settlement with automated PDF/email record',
    ],
    billingLabel: 'Invoiced only after live diagnosis',
    estimatedTimeline: 'Same-Day Network Triage',
  },
};

const mapBackendService = (
  service: BackendService
): CorporateService => {
  const category = (service.category ?? 'Technical Support').toUpperCase();
  const defaults = SERVICE_CATALOG_DEFAULTS[category];
  const backendDescription = service.description?.trim() ?? '';
  const hasShortBackendOnly = backendDescription.length > 0 && backendDescription.length < 180;

  return {
    id: service.id,
    slug: service.slug,
    name: service.name,
    category: service.category ?? 'Technical Support',
    iconName: defaults?.iconName ?? 'briefcase',
    shortDescription:
      backendDescription || defaults?.shortDescription || 'Dedicated live technical support.',
    detailedDescription: hasShortBackendOnly && defaults
      ? `${backendDescription} ${defaults.detailedDescription}`
      : backendDescription || defaults?.detailedDescription || '',
    keyFeatures:
      Array.isArray(service.specifications?.keyFeatures) &&
      service.specifications.keyFeatures.length > 0
        ? service.specifications.keyFeatures
        : defaults?.keyFeatures ?? [],
    inclusions:
      Array.isArray(service.specifications?.inclusions) &&
      service.specifications.inclusions.length > 0
        ? service.specifications.inclusions
        : defaults?.inclusions ?? [],
    pricing: {
      amount: null,
      currency: service.currency ?? 'USD',
      billingLabel: defaults?.billingLabel ?? 'Invoiced only after live diagnosis',
      isPlaceholder: false,
    },
    estimatedTimeline: defaults?.estimatedTimeline ?? 'Same-Day Live Triage',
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
