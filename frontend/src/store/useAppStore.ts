import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminUser, CorporateService, OrderQuoteSummary } from '@/types/domain.types';

interface AppState {
  // Public / Checkout flow state (convenience cache only; never trusted as payment/auth proof)
  selectedService: CorporateService | null;
  activeOrderQuote: OrderQuoteSummary | null;
  verifiedOrderId: string | null;
  activeOnboardingSessionId: string | null;

  // Admin UI & session metadata
  adminUser: AdminUser | null;
  adminSessionExpired: boolean;
  adminSidebarCollapsed: boolean;
  activeSection: string;

  // Actions
  setSelectedService: (service: CorporateService | null) => void;
  setActiveOrderQuote: (quote: OrderQuoteSummary | null) => void;
  setVerifiedOrderId: (orderId: string | null) => void;
  setActiveOnboardingSessionId: (sessionId: string | null) => void;
  setAdminUser: (user: AdminUser | null) => void;
  setAdminSessionExpired: (expired: boolean) => void;
  toggleAdminSidebar: () => void;
  setActiveSection: (sectionId: string) => void;
  clearCheckoutContext: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      selectedService: null,
      activeOrderQuote: null,
      verifiedOrderId: null,
      activeOnboardingSessionId: null,

      adminUser: null,
      adminSessionExpired: false,
      adminSidebarCollapsed: false,
      activeSection: 'home',

      setSelectedService: (selectedService) => set({ selectedService }),
      setActiveOrderQuote: (activeOrderQuote) => set({ activeOrderQuote }),
      setVerifiedOrderId: (verifiedOrderId) => set({ verifiedOrderId }),
      setActiveOnboardingSessionId: (activeOnboardingSessionId) => set({ activeOnboardingSessionId }),
      setAdminUser: (adminUser) => set({ adminUser, adminSessionExpired: false }),
      setAdminSessionExpired: (adminSessionExpired) =>
        set({ adminSessionExpired, adminUser: adminSessionExpired ? null : undefined }),
      toggleAdminSidebar: () =>
        set((state) => ({ adminSidebarCollapsed: !state.adminSidebarCollapsed })),
      setActiveSection: (activeSection) => set({ activeSection }),
      clearCheckoutContext: () =>
        set({
          activeOrderQuote: null,
          verifiedOrderId: null,
        }),
    }),
    {
      name: 'lins_corp_ui_state',
      partialize: (state) => ({
        selectedService: state.selectedService,
        verifiedOrderId: state.verifiedOrderId,
        activeOnboardingSessionId: state.activeOnboardingSessionId,
        adminSidebarCollapsed: state.adminSidebarCollapsed,
      }),
    }
  )
);
