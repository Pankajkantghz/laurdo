import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";

let server: Server;
let base: string;
let csrfHeaders: Record<string, string>;
beforeAll(async () => {
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.JWT_SECRET = "test-only-secret-not-used-for-real-accounts";
  const { initExpress } = await import("../src/loaders/express");
  const app = initExpress(express());
  await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test port");
  base = `http://127.0.0.1:${address.port}`;
  const csrf = await fetch(`${base}/api/auth/csrf`);
  csrfHeaders = { cookie: csrf.headers.get("set-cookie")!.split(";")[0], "x-csrf-token": (await csrf.json()).csrfToken };
});
afterAll(async () => { if (server) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())); });
describe("HTTP security", () => {
  it("sets security headers and restricts untrusted CORS origins", async () => {
    const response = await fetch(`${base}/api/health`, { headers: { Origin: "https://untrusted.example" } });
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    const allowed = await fetch(`${base}/api/health`, { headers: { Origin: "http://localhost:5173" } });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });
  it("requires a matching CSRF cookie and header", async () => {
    const missing = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(missing.status).toBe(403);
    const wrong = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { ...csrfHeaders, "x-csrf-token": "a".repeat(64), "content-type": "application/json" }, body: "{}" });
    expect(wrong.status).toBe(403);
    const response = await fetch(`${base}/api/auth/csrf`);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("rejects malformed and oversized JSON without exposing internals", async () => {
    const invalid = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", ...csrfHeaders }, body: "{" });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ message: "Invalid JSON" });
    const large = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", ...csrfHeaders }, body: JSON.stringify({ password: "x".repeat(110000) }) });
    expect(large.status).toBe(413);
  });
  it("limits repeated authentication attempts", async () => {
    let response: Response | undefined;
    for (let i = 0; i < 21; i++) response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", ...csrfHeaders }, body: "{}" });
    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).not.toBeNull();
  });
});
