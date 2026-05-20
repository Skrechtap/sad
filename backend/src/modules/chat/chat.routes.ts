import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { aiSecurityMiddleware } from "../../middleware/aiSecurity";
import { validateBody } from "../../middleware/validate";
import { ChatRequestSchema } from "./chat.validation";
import { createChatController } from "./chat.controller";

export const chatRouter = Router();

chatRouter.post(
  "/chat",
  validateBody(ChatRequestSchema),
  aiSecurityMiddleware,
  asyncHandler(createChatController()),
);

