import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.RUN_TRACKER_TEST_DATABASE_URL;
it.skipIf(!databaseUrl)("saves a tracked run once, exposes its route only to its owner, and preserves manual runs", async () => {
  const url = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.startsWith("/laurdo_run_tracker_test_"))
    throw new Error("Use an isolated local run tracker test database.");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "run-tracker-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = "http://127.0.0.1:" + address.port + "/api";
  const emails = [0, 1].map(() => "run-" + randomUUID() + "@example.invalid");
  const register = async (email: string) => {
    const csrf = await fetch(base + "/auth/csrf");
    const cookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie, "x-time-zone": "UTC" };
    const response = await fetch(base + "/auth/register", { method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Run test" }) });
    expect(response.status).toBe(201);
    return { ...headers, cookie: cookie + "; " + response.headers.get("set-cookie")!.split(";")[0] };
  };
  try {
    const first = await register(emails[0]), second = await register(emails[1]);
    const now = Date.now() - 10000;
    const points = [0, .0001].map((longitude, i) => ({ latitude: 0, longitude, timestamp: now + i * 2000, accuracy: 5, altitude: null, segment: 0 }));
    const input = { activeMs: 2400, maxSpeedKmh: 21.5, trackingId: randomUUID(), routePoints: points, distanceKm: .01111949, durationSeconds: 2, elapsedSeconds: 3, elevationM: null, ranAt: new Date(now).toISOString() };
    const post = (body: unknown) => fetch(base + "/runs", { method: "POST", headers: first, body: JSON.stringify(body) });
    expect((await post({ ...input, routePoints: [points[0], { ...points[1], longitude: 10 }] })).status).toBe(400);
    expect((await post({ ...input, maxSpeedKmh: 90 })).status).toBe(400);
    expect((await post({ ...input, activeMs: 5000 })).status).toBe(400);
    const saved = await post(input);
    expect(saved.status).toBe(201);
    const id = (await saved.json()).data.id;
    expect((await (await post(input)).json()).data.id).toBe(id);
    const route = await fetch(base + "/runs/" + id + "/route", { headers: first });
    expect((await route.json()).data).toMatchObject({ routePoints: points, activeMs: 2400, maxSpeedKmh: 21.5 });
    expect((await fetch(base + "/runs/" + id + "/route", { headers: second })).status).toBe(404);
    const report = await (await fetch(base + "/reports/progress", { headers: first })).json();
    expect(report.data.runSummary.entries.find((r: { id: string }) => r.id === id).hasRoute).toBe(true);
    expect((await post({ distanceKm: 5, durationSeconds: 1800 })).status).toBe(201);
    expect((await fetch(base + "/runs/" + id, { method: "DELETE", headers: first })).status).toBe(204);
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    await prisma.$disconnect();
  }
});
