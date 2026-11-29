import { randomBytes, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request, RequestHandler, Response } from "express";

const production = process.env.NODE_ENV === "production";
const sessionName = production ? "__Host-laurdo_session" : "laurdo_session";
const csrfName = production ? "__Host-laurdo_csrf" : "laurdo_csrf";
const options: CookieOptions = { httpOnly: true, secure: production, sameSite: "lax", path: "/" };
const readCookie = (req: Request, name: string): string | undefined => {
  const matches = (req.headers.cookie ?? "").split(";").map(part => part.trim()).filter(part => part.startsWith(`${name}=`));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : undefined;
};
export const sessionToken = (req: Request) => readCookie(req, sessionName);
export const setSessionCookie = (res: Response, token: string) => res.cookie(sessionName, token, options);
export const clearSessionCookie = (res: Response) => res.clearCookie(sessionName, options);
export const issueCsrf: RequestHandler = (req, res) => {
  let token = readCookie(req, csrfName);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    token = randomBytes(32).toString("hex");
    res.cookie(csrfName, token, options);
  }
  res.setHeader("Cache-Control", "no-store");
  res.json({ csrfToken: token });
};
export const csrfProtection: RequestHandler = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) { next(); return; }
  const cookie = readCookie(req, csrfName);
  const header = req.get("X-CSRF-Token");
  if (!cookie || !header || !/^[a-f0-9]{64}$/.test(cookie) || !/^[a-f0-9]{64}$/.test(header) || !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) {
    res.status(403).json({ message: "Invalid CSRF token" }); return;
  }
  next();
};
