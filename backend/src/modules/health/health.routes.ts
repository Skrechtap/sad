import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { healthController } from "./health.controller";

export const healthRouter = Router();

healthRouter.get("/health", asyncHandler(healthController));

