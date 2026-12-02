/// <reference types="vite/client" />

declare const __ENABLE_DEMO_PAGES__: boolean;

interface ImportMetaEnv {
  readonly VITE_ENABLE_DEMO_PAGES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
