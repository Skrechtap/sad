import express from "express";
import { config } from "./config";
import { apiRouter } from "./routes/api";
import { httpLogger } from "./logger/httpLogger";
import { applyEnterpriseSecurity } from "./middleware/security";
import { blockDirectFileAccess } from "./middleware/blockDirectFileAccess";
import { applyRequestLimits } from "./middleware/requestLimits";
import { notFound } from "./middleware/notFound";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  // Доверять X-Forwarded-* только за корпоративным nginx (см. TRUST_PROXY).
  app.set("trust proxy", config.env.TRUST_PROXY ? 1 : false);
  app.disable("x-powered-by");

  applyEnterpriseSecurity(app);
  applyRequestLimits(app);
  app.use(blockDirectFileAccess);
  app.use(httpLogger);

  app.use("/api", apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
