import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler";
import { validateBody } from "../../middleware/validate";
import { requireRagAdmin } from "../../middleware/ragAdmin";
import { IndexRequestSchema, SearchRequestSchema } from "./rag.validation";
import {
  ragIndexController,
  ragIndexJobController,
  ragSearchController,
  ragStatusController,
} from "./rag.controller";

export const ragRouter = Router();

ragRouter.get("/rag/status", requireRagAdmin, asyncHandler(ragStatusController));
ragRouter.get("/rag/index/job", requireRagAdmin, asyncHandler(ragIndexJobController));
ragRouter.post(
  "/rag/index",
  requireRagAdmin,
  validateBody(IndexRequestSchema),
  asyncHandler(ragIndexController),
);
ragRouter.post(
  "/rag/search",
  requireRagAdmin,
  validateBody(SearchRequestSchema),
  asyncHandler(ragSearchController),
);
