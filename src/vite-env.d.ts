/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_GA_ID?: string;
  /** Set by vite.config.ts: `vercel` if the hosting counts visits. */
  readonly VITE_VISITS?: string;
  /** Set by Vercel while it builds: where its counter lives. */
  readonly VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG?: string;
  /** Address of the server when it is not the one of the game, see online/server.ts. */
  readonly VITE_SERVER_URL?: string;
  readonly VITE_ONLINE?: string;
  readonly VITE_ONLINE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
