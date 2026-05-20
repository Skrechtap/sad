import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";

/** Парсит body через Zod и сохраняет в req.validatedBody (единый источник истины). */
export function validateBody<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    req.validatedBody = schema.parse(req.body) as T;
    next();
  };
}
