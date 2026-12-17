/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_TAGLINE: string;
  readonly VITE_APP_SINCE: string;
  readonly VITE_TIMEZONE: string;
  readonly VITE_DEFAULT_WHATSAPP: string;
  readonly VITE_INSTAGRAM: string;
  readonly VITE_FACEBOOK: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
