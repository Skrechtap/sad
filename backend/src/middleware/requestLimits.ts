import express, { type Application } from "express";
import { getSecurityProfile } from "../config/security.config";

export function applyRequestLimits(app: Application) {
  const limit = getSecurityProfile().bodyLimit;

  app.use(
    express.json({
      limit,
      strict: true,
      type: "application/json",
    }),
  );

  app.use(
    express.urlencoded({
      extended: false,
      limit,
      parameterLimit: 100,
    }),
  );
}
