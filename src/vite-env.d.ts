/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_GA_ID?: string;
  /** Set by vite.config.ts: `vercel` if the hosting counts visits. */
  readonly VITE_VISITS?: string;
  readonly VITE_ONLINE?: string;
  readonly VITE_ONLINE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
