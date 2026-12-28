import express, { Express, NextFunction, Request, Response } from "express";
import { ZodError, z } from "zod";
import { config } from "../config";
import createApiRouter from "../api";
import { cors } from "../api/middlewares/cors";
import { WorkoutError } from "../features/workouts/workout-error.js";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { csrfProtection, issueCsrf } from "../api/middlewares/session";

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const initExpress = (app: Express): Express => {
  app.disable("x-powered-by");
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] } }, hsts: process.env.NODE_ENV === "production" }));
  app.use(cors);
  app.use(config.apiPrefix, rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: "draft-8", legacyHeaders: false, message: { message: "Too many requests. Please try again later." } }));
  app.use(`${config.apiPrefix}/auth`, rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, message: { message: "Too many authentication requests. Please try again later." }, skip: (req) => req.method !== "POST" || !["/login", "/register"].includes(req.path) }));
  app.get(`${config.apiPrefix}/auth/csrf`, issueCsrf);
  app.use(config.apiPrefix, csrfProtection);
  app.use(`${config.apiPrefix}/runs`, express.json({ limit: "2mb" }));
  app.use(express.json({ limit: "100kb" }));

  app.get(`${config.apiPrefix}/health`, (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok" });
  });

  app.use(config.apiPrefix, createApiRouter());

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError("Not found", 404));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && "status" in err && err.status === 400) { res.status(400).json({ message: "Invalid JSON" }); return; }
    if (err instanceof Error && "status" in err && err.status === 413) { res.status(413).json({ message: "Request body is too large" }); return; }
    if (err instanceof ZodError) {
      res.status(400).json({
        message: "Validation failed",
        errors: z.treeifyError(err),
      });
      return;
    }

    if (err instanceof AppError || err instanceof WorkoutError) {
      res.status(err.statusCode).json({ message: err.message });
      return;
    }

    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  });

  return app;
};
