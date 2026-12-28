import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.NUTRITION_TEST_DATABASE_URL;

it.skipIf(!databaseUrl)("keeps custom meal categories and recent foods private to each user", async () => {
  const database = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(database.hostname) || database.pathname !== "/laurdo_nutrition_test") {
    throw new Error("Use an isolated local nutrition test database.");
  }
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "meal-category-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  const emails = [`categories-${randomUUID()}@example.invalid`, `categories-${randomUUID()}@example.invalid`];

  const register = async (email: string) => {
    const csrf = await fetch(`${base}/auth/csrf`);
    const cookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie };
    const response = await fetch(`${base}/auth/register`, {
      method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Category test" }),
    });
    expect(response.status).toBe(201);
    return { ...headers, cookie: `${cookie}; ${response.headers.get("set-cookie")!.split(";")[0]}` };
  };

  try {
    expect((await fetch(`${base}/meals/categories`)).status).toBe(401);
    const first = await register(emails[0]);
    const second = await register(emails[1]);
    const list = async (headers: Record<string, string>) => (await (await fetch(`${base}/meals/categories`, { headers })).json()).data;
    expect(await list(first)).toEqual(["Breakfast", "Lunch", "Dinner", "Snacks"]);
    const create = (headers: Record<string, string>, name: string) => fetch(`${base}/meals/categories`, {
      method: "POST", headers, body: JSON.stringify({ name }),
    });
    const created = await create(first, "  Pre   workout  ");
    expect(created.status).toBe(201);
    expect((await created.json()).data.name).toBe("Pre workout");
    expect((await create(first, "pre workout")).status).toBe(409);
    expect((await create(first, "bReAkFaSt")).status).toBe(409);
    expect((await create(first, "   ")).status).toBe(400);
    expect(await list(first)).toContain("Pre workout");
    expect(await list(second)).not.toContain("Pre workout");

    const food = { foodId: "173944", category: "pre workout", date: "2026-12-27", servingId: "g", quantity: 100, requestId: randomUUID() };
    const add = (headers: Record<string, string>, input: object) => fetch(`${base}/meals/add-food`, {
      method: "POST", headers, body: JSON.stringify(input),
    });
    const saved = await add(first, food);
    expect(saved.status).toBe(201);
    expect((await saved.json()).data.category).toBe("Pre workout");
    expect((await add(second, { ...food, requestId: randomUUID() })).status).toBe(400);
    const recent = await fetch(`${base}/meals/recent-foods`, { headers: first });
    const recentItems = (await recent.json()).data;
    const recentBanana = recentItems.find((item: { id: string }) => item.id === "173944");
    expect(recentBanana.recentLog.serving).toMatchObject({ id: "g", quantity: 100 });
    expect(recentBanana.recentLog.calories).toBe(89);
    expect((await (await fetch(`${base}/meals/recent-foods`, { headers: second })).json()).data).toEqual([]);

    const manual = await fetch(`${base}/reports/nutrition/meals?date=2026-12-27`, {
      method: "POST", headers: first, body: JSON.stringify({ category: "pre WORKOUT", name: "Tea", calories: 1, protein: 0, carbs: 0, fat: 0, fibre: 0 }),
    });
    expect(manual.status).toBe(201);
    expect((await manual.json()).data.category).toBe("Pre workout");

    const repeatRequest = { category: "Pre workout", date: "2026-12-28", requestId: randomUUID() };
    const repeat = (headers: Record<string, string>, body: object) => fetch(`${base}/meals/repeat-yesterday`, { method: "POST", headers, body: JSON.stringify(body) });
    const [repeatOne, repeatTwo] = await Promise.all([repeat(first, repeatRequest), repeat(first, repeatRequest)]);
    expect(repeatOne.status).toBe(201); expect(repeatTwo.status).toBe(201);
    const repeated = (await repeatOne.json()).data;
    expect(repeated).toHaveLength(2);
    expect((await repeatTwo.json()).data.map((item: { id: string }) => item.id).sort()).toEqual(repeated.map((item: { id: string }) => item.id).sort());
    const repeatedSummary = (await (await fetch(`${base}/meals/daily-summary?date=2026-12-28`, { headers: first })).json()).data;
    expect(repeatedSummary.meals).toHaveLength(2);
    expect(repeatedSummary.totals.calories).toBe(90);
    expect((await repeat(first, { ...repeatRequest, category: "Breakfast" })).status).toBe(409);
    expect((await repeat(first, { category: "Lunch", date: "2026-12-28", requestId: randomUUID() })).status).toBe(404);
    expect((await create(second, "Pre workout")).status).toBe(201);
    const secondMeal = await fetch(`${base}/reports/nutrition/meals?date=2026-12-27`, {
      method: "POST", headers: second, body: JSON.stringify({ category: "Pre workout", name: "Other user's tea", calories: 3, protein: 0, carbs: 0, fat: 0, fibre: 0 }),
    });
    expect(secondMeal.status).toBe(201);
    const removeCategory = (headers: Record<string, string>, name: string) => fetch(`${base}/meals/categories/${encodeURIComponent(name)}`, { method: "DELETE", headers });
    expect((await removeCategory(first, "Breakfast")).status).toBe(400);
    const removed = await removeCategory(first, "Pre workout");
    expect(removed.status).toBe(200);
    expect((await removed.json()).data.movedEntries).toBe(4);
    expect(await list(first)).not.toContain("Pre workout");
    expect(await list(second)).toContain("Pre workout");
    for (const day of ["2026-12-27", "2026-12-28"]) {
      const summary = (await (await fetch(`${base}/meals/daily-summary?date=${day}`, { headers: first })).json()).data;
      expect(summary.totals.calories).toBe(90);
      expect(summary.meals.every((item: { category: string }) => item.category === "Snacks")).toBe(true);
    }
    const other = (await (await fetch(`${base}/meals/daily-summary?date=2026-12-27`, { headers: second })).json()).data;
    expect(other.meals[0].category).toBe("Pre workout");
    expect((await removeCategory(first, "Pre workout")).status).toBe(404);
    expect((await create(first, "Concurrent" )).status).toBe(201);
    const [concurrentAdd, concurrentDelete] = await Promise.all([
      add(first, { ...food, category: "Concurrent", requestId: randomUUID() }), removeCategory(first, "Concurrent"),
    ]);
    expect([201, 400]).toContain(concurrentAdd.status);
    expect(concurrentDelete.status).toBe(200);
    const concurrentSummary = (await (await fetch(`${base}/meals/daily-summary?date=2026-12-27`, { headers: first })).json()).data;
    expect(concurrentSummary.meals.some((item: { category: string }) => item.category === "Concurrent")).toBe(false);
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
