import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.NUTRITION_TEST_DATABASE_URL;
it.skipIf(!databaseUrl)("isolates immutable target snapshots and recalibrates only with complete logs", async () => {
  const database = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(database.hostname) || database.pathname !== "/laurdo_nutrition_test")
    throw new Error("Use an isolated local nutrition test database.");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "target-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  const emails = [0, 1].map(() => `targets-${randomUUID()}@example.invalid`);
  const register = async (email: string) => {
    const csrf = await fetch(`${base}/auth/csrf`);
    const cookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie, "x-time-zone": "UTC" };
    const response = await fetch(`${base}/auth/register`, {
      method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Target test" }),
    });
    expect(response.status).toBe(201);
    return { ...headers, cookie: `${cookie}; ${response.headers.get("set-cookie")!.split(";")[0]}` };
  };
  const input = { weightKg: 80, heightCm: 180, ageYears: 30, sexAtBirth: "male", activityLevel: "moderate",
    goalType: "maintain", unitSystem: "metric", pregnantOrBreastfeeding: false, clinicalReview: false };
  try {
    expect((await fetch(`${base}/targets/current`)).status).toBe(401);
    const first = await register(emails[0]), second = await register(emails[1]);
    const post = (path: string, body: unknown) => fetch(`${base}/targets${path}`, { method: "POST", headers: first, body: JSON.stringify(body) });
    const preview = await post("/calculate", input);
    expect(preview.status).toBe(200);
    expect((await (await fetch(`${base}/targets/current`, { headers: first })).json()).data).toBeNull();
    expect((await post("/", { ...input, pregnantOrBreastfeeding: true })).status).toBe(422);
    const saved = await post("/", input);
    expect(saved.status).toBe(201);
    const snapshot = (await saved.json()).data;
    expect((await (await fetch(`${base}/targets/current`, { headers: second })).json()).data).toBeNull();
    expect((await post("/recalibrate", { days: 14, confirmComplete: true })).status).toBe(422);
    await expect(prisma.nutritionTarget.update({ where: { id: snapshot.id }, data: { bmr: 1 } })).rejects.toThrow();
    const user = await prisma.user.findUniqueOrThrow({ where: { email: emails[0] } });
    for (let i = 1; i <= 14; i++) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - i);
      date.setUTCHours(0, 0, 0, 0);
      await prisma.dailyLog.create({ data: { userId: user.id, date, calories: snapshot.tdee } });
      await prisma.weightEntry.create({ data: { userId: user.id, date, weightKg: 80 } });
    }
    const adaptive = await post("/recalibrate", { days: 14, confirmComplete: true });
    expect(adaptive.status).toBe(200);
    expect((await adaptive.json()).data.source).toBe("adaptive_recalibration");
    expect((await post("/recalibrate", { days: 14, confirmComplete: true })).status).toBe(422);
    expect((await (await fetch(`${base}/targets/history`, { headers: first })).json()).data).toHaveLength(2);
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    await prisma.$disconnect();
  }
});
