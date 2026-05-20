import { EnterpriseLogger } from "./enterprise-logger";
import { getWinstonLogger } from "./winston.factory";

/** Общий логгер приложения (Winston, структурированный JSON в production). */
export const logger = new EnterpriseLogger(getWinstonLogger("app"));
