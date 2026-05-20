import type { RequestHandler } from "express";
import { config } from "../config";
import { logSecurityEvent } from "../logger/enterprise-log";

function parseGroups(raw: string | undefined): string[] | undefined {
  if (!raw?.trim()) return undefined;
  return raw
    .split(/[,;]/)
    .map((g) => g.trim())
    .filter(Boolean);
}

/**
 * Доверяет identity-заголовкам от nginx / корпоративного auth proxy (oauth2-proxy, Authelia и т.д.).
 * Локальные пароли не принимаются — только доменный SSO.
 */
export const checkCorporateAuth: RequestHandler = (req, res, next) => {
  if (!config.env.CORP_AUTH_ENABLED) {
    return next();
  }

  if (config.env.NODE_ENV === "development" && config.env.CORP_AUTH_DEV_USER) {
    req.corporateUser = {
      user: config.env.CORP_AUTH_DEV_USER,
      email: config.env.CORP_AUTH_DEV_EMAIL,
      groups: parseGroups(config.env.CORP_AUTH_DEV_GROUPS),
    };
    return next();
  }

  if (config.env.CORP_AUTH_REQUIRE_TRUSTED_PROXY) {
    const trusted = req.header(config.env.CORP_AUTH_TRUSTED_HEADER);
    if (trusted !== config.env.CORP_AUTH_TRUSTED_VALUE) {
      logSecurityEvent("corp_auth_untrusted_proxy", {
        requestId: req.id,
        ip: req.ip,
        trustedHeader: config.env.CORP_AUTH_TRUSTED_HEADER,
      });
      return res.status(403).json({
        error: "CORPORATE_ACCESS_DENIED",
        message: "Access denied. Corporate authentication required.",
        requestId: req.id,
      });
    }
  }

  const user = req.header(config.env.CORP_AUTH_USER_HEADER)?.trim();
  if (!user) {
    logSecurityEvent("corp_auth_missing_user", {
      requestId: req.id,
      ip: req.ip,
      userHeader: config.env.CORP_AUTH_USER_HEADER,
    });
    return res.status(403).json({
      error: "CORPORATE_ACCESS_DENIED",
      message: "Access denied. Corporate authentication required.",
      requestId: req.id,
    });
  }

  const emailHeader = config.env.CORP_AUTH_EMAIL_HEADER;
  const groupsHeader = config.env.CORP_AUTH_GROUPS_HEADER;

  req.corporateUser = {
    user,
    email: emailHeader ? req.header(emailHeader)?.trim() : undefined,
    groups: groupsHeader ? parseGroups(req.header(groupsHeader)) : undefined,
  };

  req.log?.debug(
    { requestId: req.id, user: req.corporateUser.user },
    "Corporate auth accepted",
  );

  next();
};
