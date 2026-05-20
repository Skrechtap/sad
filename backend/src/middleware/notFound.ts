import type { RequestHandler } from "express";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: "NOT_FOUND", path: req.path, requestId: req.id });
};

