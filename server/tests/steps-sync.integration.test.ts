import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.STEP_SYNC_TEST_DATABASE_URL;
it.skipIf(!databaseUrl)("syncs cumulative steps safely and preserves manual corrections", async () => {
  const url = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.startsWith("/laurdo_steps_test_"))
    throw new Error("Use an isolated local steps test database.");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "steps-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  try {
    const csrf = await fetch(base + "/auth/csrf");
    const cookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie, "x-time-zone": "UTC" };
    const register = await fetch(base + "/auth/register", { method: "POST", headers,
      body: JSON.stringify({ email: `steps-${randomUUID()}@example.invalid`, password: "TestPass123!", name: "Steps test" }) });
    expect(register.status).toBe(201);
    const { data } = await register.json();
    const accountId = data.user.id;
    const auth = { ...headers, cookie: cookie + "; " + register.headers.get("set-cookie")!.split(";")[0] };
    const date = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const sync = (steps: number, owner = accountId, day = date) => fetch(base + "/reports/steps/sync", {
      method: "POST", headers: auth, body: JSON.stringify({ accountId: owner, date: day, steps }),
    });
    const read = async () => (await (await fetch(base + "/reports/steps?date=" + date, { headers: auth })).json()).data;
    expect((await sync(1200)).status).toBe(200);
    expect(await read()).toMatchObject({ steps: 1200, source: "device" });
    await sync(1200);
    await sync(800);
    expect(await read()).toMatchObject({ steps: 1200, source: "device" });
    await sync(1500);
    expect(await read()).toMatchObject({ steps: 1500, source: "device" });
    expect((await sync(2000, randomUUID())).status).toBe(403);
    expect((await sync(2000, accountId, "2099-01-01")).status).toBe(400);
    const put = (body: unknown) => fetch(base + "/reports/steps?date=" + date, {
      method: "PUT", headers: auth, body: JSON.stringify(body),
    });
    expect((await put({ goal: 8000 })).status).toBe(200);
    expect(await read()).toMatchObject({ steps: 1500, source: "device", goal: 8000 });
    expect((await put({ steps: 900 })).status).toBe(200);
    await sync(2200);
    expect(await read()).toMatchObject({ steps: 900, source: "manual" });
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
