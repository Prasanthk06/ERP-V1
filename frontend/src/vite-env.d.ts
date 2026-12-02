/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_USE_MOCK_API?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_ENABLE_AI_CHAT?: string;
  readonly VITE_ENABLE_ADMIN_SERVICE_MANAGEMENT?: string;
  readonly VITE_SHOW_TESTIMONIALS?: string;
  readonly VITE_PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.glsl?raw' {
  const content: string;
  export default content;
}

declare module '*.glsl' {
  const content: string;
  export default content;
}
