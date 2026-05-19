/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Customer slug for the demo — corresponds to demos/<slug>/ directory. */
  readonly VITE_DEMO_CUSTOMER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
