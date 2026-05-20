import { Router } from "express";
import { checkCorporateAuth } from "../middleware/checkCorporateAuth";
import { healthRouter } from "../modules/health/health.routes";
import { authRouter } from "../modules/auth/auth.routes";
import { chatRouter } from "../modules/chat/chat.routes";
import { ragRouter } from "../modules/rag/rag.routes";

export const apiRouter = Router();

/** Публичная проверка (корпоративные SSO-заголовки не нужны). */
apiRouter.use(healthRouter);

/** Корпоративный доступ — все маршруты ниже требуют identity от reverse proxy. */
apiRouter.use(checkCorporateAuth);
apiRouter.use(authRouter);
apiRouter.use(chatRouter);
apiRouter.use(ragRouter);

