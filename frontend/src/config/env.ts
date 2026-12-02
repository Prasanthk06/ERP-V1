const rawApiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Normalized public runtime configuration.
 * All VITE_* environment values are public and visible in browser bundles.
 * Never store secrets, webhook URLs, or private API keys here.
 */
export const env = {
  appName: import.meta.env.VITE_APP_NAME || 'Lin and S Corporation',
  apiBaseUrl: rawApiBase.replace(/\/+$/, ''),
  useMockApi: import.meta.env.VITE_USE_MOCK_API !== 'false',
  enableAiChat: import.meta.env.VITE_ENABLE_AI_CHAT !== 'false',
  enableAdminServiceManagement: import.meta.env.VITE_ENABLE_ADMIN_SERVICE_MANAGEMENT !== 'false',
  showTestimonials: import.meta.env.VITE_SHOW_TESTIMONIALS === 'true',
  publicSiteUrl: import.meta.env.VITE_PUBLIC_SITE_URL || 'https://www.linandscorp.example.com',
} as const;
