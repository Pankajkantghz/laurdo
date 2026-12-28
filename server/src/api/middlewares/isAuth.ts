import { NextFunction, Request, Response } from "express";
import { authenticateToken } from "../../features/auth/auth.service";
import { handleAuthError } from "../../utils/handleAuthError";
import { sessionToken } from "./session";


export const isAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = sessionToken(req);
    if (!token) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const { user, auth } = await authenticateToken(token);

    req.user = user;
    req.auth = auth;
    next();
  } catch (error) {
    handleAuthError(error, res, next);
  }
};
