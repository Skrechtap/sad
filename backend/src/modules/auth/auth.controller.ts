import type { RequestHandler } from "express";

export const authSessionController: RequestHandler = (req, res) => {
  const u = req.corporateUser;
  if (!u) {
    return res.status(403).json({
      error: "CORPORATE_ACCESS_DENIED",
      message: "Access denied. Corporate authentication required.",
      requestId: req.id,
    });
  }

  res.json({
    authenticated: true,
    user: {
      username: u.user,
      email: u.email ?? null,
      groups: u.groups ?? [],
    },
  });
};
