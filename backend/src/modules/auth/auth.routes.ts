import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { authSessionController } from "./auth.controller";

export const authRouter = Router();

/** Текущая корпоративная сессия (identity из заголовков reverse proxy). */
authRouter.get("/auth/me", asyncHandler(authSessionController));
