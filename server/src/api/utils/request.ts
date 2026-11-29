import type { Request, Response } from "express";

export const getAuthenticatedUserId = (
  req: Request,
  res: Response,
): string | null => {
  const userId = req.auth?.userId ?? req.user?.id;
  if (userId) return userId;
  res.status(401).json({ message: "Unauthorized" });
  return null;
};
