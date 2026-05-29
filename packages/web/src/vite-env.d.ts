/// <reference types="vite/client" />

/* eslint-disable @typescript-eslint/consistent-type-definitions */

interface ImportMetaEnv {
  readonly VITE_EDGIES_API_WS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
