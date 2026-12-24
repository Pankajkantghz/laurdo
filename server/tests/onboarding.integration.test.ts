import { expect, it } from "vitest";
import express from "express";
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.LOCAL_CATALOG_TEST_DATABASE_URL;

it.skipIf(!databaseUrl)("saves first-time answers to the account", async () => {
  const database = new URL(databaseUrl!);
  if (database.host !== "127.0.0.1:5544" || database.pathname !== "/laurdo_catalog_local" || database.search) throw new Error("Isolated local database required");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "local-onboarding-test-secret-not-used-for-real-accounts";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  const email = `onboarding-test-${randomUUID()}@example.invalid`;
  try {
    const csrf = await fetch(`${base}/auth/csrf`);
    const csrfCookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie: csrfCookie };
    const signup = await fetch(`${base}/auth/register`, { method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Setup test" }) });
    expect(signup.status).toBe(201);
    const sessionCookie = signup.headers.get("set-cookie")!.split(";")[0];
    const authorized = { ...headers, cookie: `${csrfCookie}; ${sessionCookie}` };
    const saved = await fetch(`${base}/auth/me`, { method: "PATCH", headers: authorized, body: JSON.stringify({
      name: "Setup test", avatarId: "AVATAR_01", age: 28, heightCm: 170, weightKg: 70,
      trainingPreferences: { goal: "STRENGTH", experience: "BEGINNER", workoutType: "HOME", gender: "PREFER_NOT" },
    }) });
    expect(saved.status).toBe(200);
    const updated = (await saved.json()).data;
    expect(updated.heightCm).toBe(170);
    expect(updated.weightKg).toBe(70);
    expect(updated.trainingPreferences.gender).toBe("PREFER_NOT");
    const profile = await fetch(`${base}/auth/me`, { headers: authorized });
    expect(profile.status).toBe(200);
    expect((await profile.json()).data.trainingPreferences).toEqual(updated.trainingPreferences);
  } finally {
    await prisma.user.deleteMany({ where: { email } });
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
