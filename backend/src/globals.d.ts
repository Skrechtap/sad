/// <reference types="node" />

/** Предпочтительно AppEnv из config/env.ts для типизированной конфигурации. */
declare namespace NodeJS {
  interface ProcessEnv {
    NODE_ENV?: string;
    PORT?: string;
    TRUST_PROXY?: string;
    CORS_ORIGIN?: string;
    CORS_ORIGINS?: string;
    [key: string]: string | undefined;
  }
}
