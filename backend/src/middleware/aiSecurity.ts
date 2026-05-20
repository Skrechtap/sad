import type { RequestHandler } from "express";
import type { ChatRequestDto } from "../modules/chat/chat.validation";
import { PromptSecurityError } from "../services/security/prompt-security.errors";
import { getPromptSecurityService } from "../services/security/prompt-security.service";

/**
 * Выполняется после validateBody. Санитизирует проверенные сообщения (не сырой req.body).
 */
export const aiSecurityMiddleware: RequestHandler = (req, _res, next) => {
  const body = req.validatedBody as ChatRequestDto | undefined;
  if (!body?.messages?.length) return next();

  try {
    const security = getPromptSecurityService();
    const result = security.secureChatMessages(body.messages, {
      requestId: req.id,
      ip: req.ip,
    });

    req.validatedBody = { ...body, messages: result.messages };
    req.promptSecurity = {
      findings: result.findings,
      sanitized: true,
    };

    next();
  } catch (e) {
    if (e instanceof PromptSecurityError) return next(e);
    next(e);
  }
};
