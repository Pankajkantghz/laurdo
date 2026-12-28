import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.NUTRITION_TEST_DATABASE_URL;

it.skipIf(!databaseUrl)("searches foods and returns accurately scaled nutrients with units", async () => {
  const database = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(database.hostname) || database.pathname !== "/laurdo_nutrition_test") {
    throw new Error("Use an isolated local nutrition test database.");
  }
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "food-api-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = `http://127.0.0.1:${address.port}/api`;
  const email = `food-api-${randomUUID()}@example.invalid`;
  const volumeId = BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 12)}`).toString();
  const productId = BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 12)}`).toString();
  const eggProductId = BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 12)}`).toString();
  const plainMilkId = BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 12)}`).toString();
  const brandMilkId = BigInt(`0x${randomUUID().replaceAll("-", "").slice(0, 12)}`).toString();
  try {
    await prisma.brandedFood.create({ data: {
      id: productId, name: "Test branded snack", brand: "Example Foods", barcode: "9849361047170",
      source: "Test dataset", basisUnit: "g", nutrients: { calories: 200, vitaminB1: 0.2 },
      portions: [{ label: "one portion", grams: 50 }],
    } });
    await prisma.brandedFood.create({ data: {
      id: volumeId, name: "Test juice", brand: "Test", source: "Test dataset", basisUnit: "ml",
      nutrients: { calories: 40, protein: 1, vitaminC: 20 },
      portions: [{ id: "label-serving", label: "1 serving", ml: 240 }],
    } });
    await prisma.brandedFood.create({ data: {
      id: eggProductId, name: "Boiled eggs", brand: "Example Foods", source: "Test dataset", basisUnit: "g",
      nutrients: { calories: 150 }, portions: [],
    } });
    await prisma.brandedFood.createMany({ data: [
      { id: plainMilkId, name: "Cows milk", brand: "Example", source: "Test dataset", basisUnit: "g", nutrients: { calories: 60 }, portions: [] },
      { id: brandMilkId, name: "Chocolate milk", brand: "Cow", source: "Test dataset", basisUnit: "g", nutrients: { calories: 100 }, portions: [] },
    ] });
    expect((await fetch(`${base}/foods?q=banana`)).status).toBe(401);
    const csrf = await fetch(`${base}/auth/csrf`);
    const csrfCookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie: csrfCookie };
    const signup = await fetch(`${base}/auth/register`, {
      method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Food API test" }),
    });
    expect(signup.status).toBe(201);
    const sessionCookie = signup.headers.get("set-cookie")!.split(";")[0];
    const authorized = { ...headers, cookie: `${csrfCookie}; ${sessionCookie}` };

    // The production query expression must stay compatible with the GIN index.
    const plan = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;
      return tx.$queryRaw<Array<{ "QUERY PLAN": string }>>`EXPLAIN SELECT id FROM branded_foods
        WHERE to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
          @@ to_tsquery('simple', 'boiled:* & egg:*')`;
    });
    expect(plan.map(row => row["QUERY PLAN"]).join(" ")).toContain("branded_foods_search_idx");

    const search = await fetch(`${base}/foods?q=besan&limit=1&offset=0`, { headers: authorized });
    const found = (await search.json()).data;
    expect(found.total).toBeGreaterThan(0);
    expect(found.foods).toHaveLength(1);
    expect(found.foods[0].id).toBe("174288");
    expect(found.nutrientUnits.vitaminB1).toBe("mg");

    const ranked = (await (await fetch(`${base}/foods?q=boiled%20egg&limit=100`, { headers: authorized })).json()).data;
    const brandedEgg = ranked.foods.findIndex((item: { id: string }) => item.id === eggProductId);
    const eggplant = ranked.foods.findIndex((item: { name: string }) => /eggplant/i.test(item.name));
    expect(brandedEgg).toBeGreaterThanOrEqual(0);
    expect(eggplant).toBeGreaterThan(brandedEgg);
    const nextPage = (await (await fetch(`${base}/foods?q=boiled%20egg&limit=1&offset=1`, { headers: authorized })).json()).data;
    expect(nextPage.foods[0].id).toBe(ranked.foods[1].id);

    for (const [query, expected] of [["banana", /^bananas?\b/i], ["rice", /^rice\b/i], ["oats", /^oats\b/i], ["paneer", /^cheese, paneer$/i]] as const) {
      const result = (await (await fetch(`${base}/foods?q=${encodeURIComponent(query)}`, { headers: authorized })).json()).data;
      expect(result.foods[0].name).toMatch(expected);
    }

    const milk = (await (await fetch(`${base}/foods?q=cows%20milk`, { headers: authorized })).json()).data;
    expect(["172217", "171265"]).toContain(milk.foods[0].id);
    const possessiveMilk = (await (await fetch(`${base}/foods?q=cow%27s%20milk`, { headers: authorized })).json()).data;
    expect(possessiveMilk.foods[0].id).toBe(milk.foods[0].id);
    const { searchBrandedFoods } = await import("../src/features/nutrition/branded-food.service");
    const brandedMilk = await searchBrandedFoods("cows milk", 0, 30, "exact");
    expect(brandedMilk.foods.findIndex(item => item.id === plainMilkId)).toBeLessThan(brandedMilk.foods.findIndex(item => item.id === brandMilkId));

    const barcode = await fetch(`${base}/foods?q=9849361047170`, { headers: authorized });
    expect((await barcode.json()).data.foods[0].id).toBe(productId);
    const details = await fetch(`${base}/foods/${productId}?grams=50`, { headers: authorized });
    const food = (await details.json()).data;
    expect(food.grams).toBe(50);
    expect(food.nutrients.calories).toBe(100);
    expect(food.nutrients.vitaminB1).toBe(0.1);
    expect(food.nutrients.iodine).toBeNull();
    expect(food.nutrientsPer100g.vitaminB1).toBe(0.2);
    expect(food.nutrientUnits.vitaminD2).toBe("µg");

    const banana = await fetch(`${base}/foods/173944?grams=50`, { headers: authorized });
    expect((await banana.json()).data.nutrients.vitaminB1).toBe(0.0155);
    for (const path of ["/foods?limit=101", "/foods?offset=-1", "/foods/173944?grams=0", "/foods/173944?grams=1.234"]) {
      expect((await fetch(base + path, { headers: authorized })).status).toBe(400);
    }
    expect((await fetch(`${base}/foods/999999999999999`, { headers: authorized })).status).toBe(404);
    expect((await fetch(`${base}/reports/nutrition/foods?q=besan`, { headers: authorized })).status).toBe(200);

    const searchRoute = await fetch(`${base}/foods/search?q=besan`, { headers: authorized });
    expect((await searchRoute.json()).data.foods[0].id).toBe("174288");
    const servings = await fetch(`${base}/foods/173944/servings`, { headers: authorized });
    const options = (await servings.json()).data.servings;
    expect(options.find((item: { id: string }) => item.id === "usda-93514").grams).toBe(101);
    expect(options.find((item: { id: string }) => item.id === "oz").grams).toBeCloseTo(28.349523125);
    expect(options.some((item: { id: string }) => item.id === "ml")).toBe(false);

    const nutrition = await fetch(`${base}/foods/173944/nutrition?servingId=usda-93514&quantity=1.5`, { headers: authorized });
    const calculated = (await nutrition.json()).data;
    expect(calculated.grams).toBe(151.5);
    expect(calculated.nutrients.calories).toBe(134.835);
    expect(calculated.nutrients.water).not.toBeNull();
    expect(calculated.groups.map((group: { id: string }) => group.id)).toEqual(["carbs", "fat", "vitamins", "minerals"]);
    const custom = await fetch(`${base}/foods/173944/calculate-nutrition`, {
      method: "POST", headers: authorized, body: JSON.stringify({ servingId: "custom_g", quantity: 151.5 }),
    });
    expect((await custom.json()).data.nutrients.calories).toBe(134.835);
    const ounces = await fetch(`${base}/foods/173944/calculate-nutrition`, {
      method: "POST", headers: authorized, body: JSON.stringify({ servingId: "oz", quantity: 2 }),
    });
    expect((await ounces.json()).data.grams).toBeCloseTo(56.69904625, 8);
    const invalidVolume = await fetch(`${base}/foods/173944/calculate-nutrition`, {
      method: "POST", headers: authorized, body: JSON.stringify({ servingId: "ml", quantity: 100 }),
    });
    expect(invalidVolume.status).toBe(400);
    const liquid = await fetch(`${base}/foods/${volumeId}/calculate-nutrition`, {
      method: "POST", headers: authorized, body: JSON.stringify({ servingId: "cup_us", quantity: 1 }),
    });
    const liquidData = (await liquid.json()).data;
    expect(liquidData.grams).toBeNull();
    expect(liquidData.volumeMl).toBeCloseTo(236.5882365, 5);
    expect(liquidData.nutrients.calories).toBeCloseTo(94.635295);
    expect((await fetch(`${base}/foods/${volumeId}?grams=100`, { headers: authorized })).status).toBe(400);

    const preferences = { region: "US", weightUnit: "oz", volumeUnit: "fl_oz_us" };
    const preferenceSave = await fetch(`${base}/users/preferences/measurement`, { method: "PUT", headers: authorized, body: JSON.stringify(preferences) });
    expect(preferenceSave.status).toBe(200);
    expect((await (await fetch(`${base}/users/preferences/measurement`, { headers: authorized })).json()).data).toEqual(preferences);

    const requestId = randomUUID();
    const meal = { foodId: "173944", category: "Breakfast", date: "2026-12-27", servingId: "usda-93514", quantity: 1.5, requestId };
    const add = () => fetch(`${base}/meals/add-food`, { method: "POST", headers: authorized, body: JSON.stringify(meal) });
    const [firstAdd, secondAdd] = await Promise.all([add(), add()]);
    expect(firstAdd.status).toBe(201);
    expect(secondAdd.status).toBe(201);
    const first = (await firstAdd.json()).data;
    expect((await secondAdd.json()).data.id).toBe(first.id);
    expect(first.grams).toBe(151.5);
    expect(first.serving.id).toBe("usda-93514");
    expect(first.nutritionSnapshot.nutrients.calories).toBe(134.835);
    const conflict = await fetch(`${base}/meals/add-food`, { method: "POST", headers: authorized, body: JSON.stringify({ ...meal, quantity: 2 }) });
    expect(conflict.status).toBe(409);
    const daily = await fetch(`${base}/meals/daily-summary?date=2026-12-27`, { headers: authorized });
    const summary = (await daily.json()).data;
    expect(summary.meals).toHaveLength(1);
    expect(summary.totals.calories).toBe(134.835);
    expect(summary.nutrients.water.value).toBe(calculated.nutrients.water);
    const addLiquid = await fetch(`${base}/meals/add-food`, {
      method: "POST", headers: authorized, body: JSON.stringify({
        foodId: volumeId, category: "Lunch", date: "2026-12-27",
        servingId: "cup_us", quantity: 1, requestId: randomUUID(),
      }),
    });
    expect(addLiquid.status).toBe(201);
    const savedLiquid = (await addLiquid.json()).data;
    expect(savedLiquid.grams).toBeNull();
    expect(savedLiquid.volumeMl).toBeCloseTo(236.5882365, 8);
    expect(savedLiquid.nutritionSnapshot.basisUnit).toBe("ml");
    expect(savedLiquid.nutritionSnapshot.nutrients.calories).toBeCloseTo(94.6352946, 7);
    const afterLiquid = (await (await fetch(`${base}/meals/daily-summary?date=2026-12-27`, { headers: authorized })).json()).data;
    expect(afterLiquid.meals).toHaveLength(2);
    expect(afterLiquid.totals.calories).toBeCloseTo(229.4702946, 7);

    const editBody = { kind: "food", date: "2026-12-27", category: "Dinner", servingId: "usda-93514", quantity: 2 };
    const edit = () => fetch(`${base}/meals/${first.id}`, { method: "PUT", headers: authorized, body: JSON.stringify(editBody) });
    const changed = await edit();
    expect(changed.status).toBe(200);
    const changedMeal = (await changed.json()).data;
    expect(changedMeal.category).toBe("Dinner");
    expect(changedMeal.grams).toBe(202);
    expect(changedMeal.calories).toBe(179.78);
    expect((await edit()).status).toBe(200);
    const afterEdit = (await (await fetch(`${base}/meals/daily-summary?date=2026-12-27`, { headers: authorized })).json()).data;
    expect(afterEdit.meals).toHaveLength(2);
    expect(afterEdit.totals.calories).toBeCloseTo(274.4152946, 7);
    expect((await fetch(`${base}/meals/${first.id}`, { method: "PUT", headers: authorized, body: JSON.stringify({ ...editBody, servingId: "ml" }) })).status).toBe(400);
    expect((await fetch(`${base}/meals/${first.id}`, { method: "PUT", headers: authorized, body: JSON.stringify({ ...editBody, date: "2026-12-26" }) })).status).toBe(404);
  } finally {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.brandedFood.deleteMany({ where: { id: { in: [productId, volumeId, eggProductId, plainMilkId, brandMilkId] } } });
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
