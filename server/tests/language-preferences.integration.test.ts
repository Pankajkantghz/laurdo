import { expect, it } from "vitest";
import express from "express";
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.LOCAL_CATALOG_TEST_DATABASE_URL;

it.skipIf(!databaseUrl)("persists language across sessions without changing profile measurements", async () => {
  const database = new URL(databaseUrl!);
  if (database.host !== "127.0.0.1:5544" || database.pathname !== "/laurdo_catalog_local" || database.search) throw new Error("Isolated local database required");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "local-language-test-secret-not-used-for-real-accounts";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  const email = `language-test-${randomUUID()}@example.invalid`;
  const password = "TestPass123!";
  try {
    const csrf = await fetch(`${base}/auth/csrf`);
    const csrfCookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie: csrfCookie };
    const anonymous = await fetch(`${base}/auth/me/language`, { method: "PATCH", headers, body: JSON.stringify({ preferredLanguage: "hi" }) });
    expect(anonymous.status).toBe(401);
    const signup = await fetch(`${base}/auth/register`, { method: "POST", headers, body: JSON.stringify({ email, password, name: "Language test" }) });
    expect(signup.status).toBe(201);
    const sessionCookie = signup.headers.get("set-cookie")!.split(";")[0];
    const authorized = { ...headers, cookie: `${csrfCookie}; ${sessionCookie}` };
    const invalid = await fetch(`${base}/auth/me/language`, { method: "PATCH", headers: authorized, body: JSON.stringify({ preferredLanguage: "bad" }) });
    expect(invalid.status).toBe(400);
    const saved = await fetch(`${base}/auth/me/language`, { method: "PATCH", headers: authorized, body: JSON.stringify({ preferredLanguage: "hi" }) });
    expect(saved.status).toBe(200);
    expect((await saved.json()).data.preferredLanguage).toBe("hi");
    const login = await fetch(`${base}/auth/login`, { method: "POST", headers, body: JSON.stringify({ email, password }) });
    expect(login.status).toBe(200);
    const user = (await login.json()).data.user;
    expect(user.preferredLanguage).toBe("hi");
    expect(user.weightKg).toBeNull();
  } finally {
    await prisma.user.deleteMany({ where: { email } });
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
