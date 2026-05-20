import cookieParser from "cookie-parser";
import type { Application, CookieOptions, Response } from "express";
import { config } from "../config";
import { getSecurityProfile } from "../config/security.config";

export function applySecureCookies(app: Application) {
  if (config.env.COOKIE_SECRET) {
    app.use(cookieParser(config.env.COOKIE_SECRET));
  } else {
    app.use(cookieParser());
  }
}

/** Использовать при установке cookies приложения (SSO-сессии задаёт auth proxy). */
export function secureCookieOptions(overrides: Partial<CookieOptions> = {}): CookieOptions {
  const c = getSecurityProfile().cookies;
  return {
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
    signed: c.signed,
    path: "/",
    ...overrides,
  };
}

export function setSecureCookie(res: Response, name: string, value: string, maxAgeMs?: number) {
  res.cookie(name, value, {
    ...secureCookieOptions(),
    maxAge: maxAgeMs,
  });
}
