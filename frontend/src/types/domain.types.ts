export type PaymentStatus =
  | 'order_creation'
  | 'payment_processing'
  | 'payment_pending'
  | 'payment_verification'
  | 'payment_successful'
  | 'payment_failed'
  | 'payment_cancelled'
  | 'network_failure';

export type PaymentProvider = 'stripe' | 'paypal' | 'razorpay' | 'unconfirmed';

export type OnboardingStatus = 'not_started' | 'in_progress' | 'completed';

export type ConversationStatus = 'active' | 'escalated' | 'resolved';

export interface CorporateService {
  id: string;
  slug: string;
  name: string;
  category: string;
  iconName: 'briefcase' | 'shield' | 'layers' | 'compass' | 'barChart' | 'workflow';
  shortDescription: string;
  detailedDescription: string;
  keyFeatures: string[];
  inclusions: string[];
  pricing: {
    amount: number | null;
    currency: string;
    billingLabel: string;
    isPlaceholder: boolean;
  };
  estimatedTimeline: string;
  isPlaceholder: boolean;
  isActive: boolean;
}

export interface CustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  createdAt: string;
  totalOrders: number;
  totalSpent: number;
  currency: string;
  onboardingStatus: OnboardingStatus;
  latestPaymentStatus: PaymentStatus;
  purchasedServiceIds: string[];
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  companyName: string;
  serviceId: string;
  serviceName: string;
  subtotal: number;
  taxAmount: number;
  discount?: number;
  finalPayableAmount: number;
  currency: string;
  paymentProvider: PaymentProvider;
  paymentStatus: PaymentStatus;
  onboardingStatus: OnboardingStatus;
  onboardingSessionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  transactionId: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  serviceName: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  paidAt: string;
  failureReason?: string;
  refundSupportedByBackend: boolean;
}

export interface OnboardingQuestion {
  id: string;
  order: number;
  prompt: string;
  helperText: string;
  inputType: 'text' | 'select' | 'textarea';
  options?: string[];
  placeholder: string;
  required: boolean;
}

export interface OnboardingAnswer {
  questionId: string;
  questionOrder: number;
  questionPrompt: string;
  answer: string;
  answeredAt: string;
}

export interface OnboardingSession {
  sessionId: string;
  orderId: string;
  customerId: string;
  customerName: string;
  companyName: string;
  serviceId: string;
  serviceName: string;
  status: OnboardingStatus;
  currentQuestionIndex: number;
  completionPercentage: number;
  answers: OnboardingAnswer[];
  aiEnabled: boolean;
  startedAt: string;
  completedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user' | 'system';
  content: string;
  timestamp: string;
  stage: 'onboarding' | 'ai';
  status?: 'sent' | 'error' | 'streaming';
  questionOrder?: number;
}

export interface CustomerConversation {
  id: string;
  sessionId: string;
  customerId: string;
  customerName: string;
  companyName: string;
  serviceName: string;
  status: ConversationStatus;
  escalationRequested: boolean;
  escalationReason?: string;
  startedAt: string;
  lastMessageAt: string;
  messages: ChatMessage[];
}

export interface TestimonialItem {
  id: string;
  customerName: string;
  designation: string;
  companyName: string;
  feedback: string;
  avatarUrl?: string;
  companyLogoUrl?: string;
  approved: boolean;
}

export interface ContactEnquiryPayload {
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  interestedServiceId: string;
  message: string;
}

export interface ContactEnquiryResponse {
  referenceId: string;
  receivedAt: string;
  status: 'received';
}

export interface CheckoutCustomerPayload {
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  taxId?: string;
  notes?: string;
}

export interface CreateOrderPayload {
  serviceId: string;
  customer: CheckoutCustomerPayload;
  paymentProvider: PaymentProvider;
  acceptedTerms: boolean;
}

export interface OrderQuoteSummary {
  orderId: string;
  orderNumber: string;
  serviceId: string;
  serviceName: string;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  finalPayableAmount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  providerSessionUrl?: string;
  isMockMode?: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'operations_manager' | 'support_analyst';
  backendRole?: 'ADMIN' | 'AGENT' | 'SUPER_TECHNICIAN';
  permissions: {
    manageServices: boolean;
    issueRefunds: boolean;
    viewConversations: boolean;
  };
}

export interface AdminAuthResponse {
  token: string;
  expiresAt: string;
  user: AdminUser;
}

export interface AdminDashboardMetrics {
  isMockData: boolean;
  kpis: {
    totalCustomers: number;
    totalOrders: number;
    totalRevenue: number;
    currency: string;
    successfulPayments: number;
    pendingPayments: number;
    completedOnboarding: number;
    pendingOnboarding: number;
  };
  revenueSeries: Array<{ period: string; revenue: number; orders: number }>;
  customerGrowthSeries: Array<{ period: string; customers: number; onboarded: number }>;
  paymentDistribution: Array<{ status: string; count: number; color: string }>;
  recentTransactions: PaymentTransaction[];
  recentCustomers: CustomerRecord[];
  recentOnboarding: OnboardingSession[];
}

export interface AdminNotification {
  id: string;
  title: string;
  description: string;
  category: 'payment' | 'onboarding' | 'escalation' | 'system';
  createdAt: string;
  read: boolean;
}
