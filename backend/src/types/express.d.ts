import "express-serve-static-core";
import type { EnterpriseLogger } from "../logger/enterprise-logger";

export type CorporateUser = {
  user: string;
  email?: string;
  groups?: string[];
};

export type PromptSecurityMeta = {
  findings: unknown[];
  sanitized: boolean;
};

declare module "express-serve-static-core" {
  interface Request {
    id?: string;
    corporateUser?: CorporateUser;
    log?: EnterpriseLogger;
    /** Устанавливается validateBody() — предпочтительный источник для обработчиков. */
    validatedBody?: unknown;
    promptSecurity?: PromptSecurityMeta;
  }
}
