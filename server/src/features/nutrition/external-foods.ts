import type { Food } from "./food-catalog.service.js";

type Json = Record<string, any>;
const object = (value: unknown): Json => value && typeof value === "object" ? value as Json : {};
const list = (value: unknown): Json[] => (Array.isArray(value) ? value : value ? [value] : []).map(object);
const number = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const url = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams(params)}`;
const headers = () => ({ "User-Agent": "Laurdo/1.0 (https://github.com/Pankajkantghz/laurdo)", Accept: "application/json" });
const request = async (endpoint: string, init: RequestInit = {}): Promise<Json> => {
  const response = await fetch(endpoint, { ...init, headers: { ...headers(), ...init.headers }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Food provider returned HTTP ${response.status}`);
  return object(await response.json());
};

// Bounded, short-lived caches reduce upstream calls and coalesce concurrent searches.
const cache = new Map<string, { expires: number; promise: Promise<unknown> }>();
const cached = <T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> => {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.promise as Promise<T>;
  if (cache.size >= 300) cache.delete(cache.keys().next().value!);
  const promise = fn().catch(error => { cache.delete(key); throw error; });
  cache.set(key, { expires: Date.now() + ttl, promise });
  return promise;
};
const minute = 60_000;
let offRequests: number[] = [];
const allowOffSearch = () => {
  offRequests = offRequests.filter(time => time > Date.now() - minute);
  if (offRequests.length >= 8) return false;
  offRequests.push(Date.now());
  return true;
};

export const mapOpenFoodFacts = (product: Json): Food | undefined => {
  const code = String(product.code ?? "");
  const name = String(product.product_name ?? product.product_name_en ?? "").trim();
  const n = object(product.nutriments);
  if (!/^\d{8,14}$/.test(code) || !name || number(n["energy-kcal_100g"]) === null) return undefined;
  // Open Food Facts normalizes nutrient fields to 100 g or 100 ml.
  const basisUnit = product.nutrition_data_per === "100ml" ? "ml" : "g";
  return {
    id: `off:${code}`, name, aliases: [], brand: String(product.brands ?? "").trim() || null,
    barcode: code, source: "Open Food Facts", sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
    basisUnit, portions: [],
    nutrients: { calories: number(n["energy-kcal_100g"]), protein: number(n.proteins_100g),
      carbs: number(n.carbohydrates_100g), fat: number(n.fat_100g), fibre: number(n.fiber_100g),
      sugar: number(n.sugars_100g), saturatedFat: number(n["saturated-fat_100g"]),
      sodium: number(n.sodium_100g) === null ? null : number(n.sodium_100g)! * 1000 },
  };
};

const offFields = "code,product_name,product_name_en,brands,nutrition_data_per,nutriments";
const offSearch = async (query: string) => {
  if (process.env.OPEN_FOOD_FACTS_ENABLED === "false" || !allowOffSearch()) return [];
  const data = await request(url("https://world.openfoodfacts.org/cgi/search.pl", {
    search_terms: query, search_simple: "1", action: "process", json: "1", page_size: "8", fields: offFields,
  }));
  return list(data.products).map(mapOpenFoodFacts).filter((food): food is Food => !!food);
};

const fatToken = async () => cached("fatsecret-token", 50 * minute, async () => {
  const credentials = Buffer.from(`${process.env.FATSECRET_CLIENT_ID}:${process.env.FATSECRET_CLIENT_SECRET}`).toString("base64");
  const data = await request("https://oauth.fatsecret.com/connect/token", {
    method: "POST", headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials&scope=basic",
  });
  if (!data.access_token) throw new Error("FatSecret authentication failed");
  return String(data.access_token);
});
const fatRequest = async (path: string, params: Record<string, string>) => request(
  url(`https://platform.fatsecret.com/rest/${path}`, { ...params, format: "json" }),
  { headers: { Authorization: `Bearer ${await fatToken()}` } },
);
export const mapFatSecret = (data: Json): Food | undefined => {
  const food = object(data.food);
  const id = String(food.food_id ?? "");
  if (!/^\d{1,20}$/.test(id) || !food.food_name) return undefined;
  const servings = list(object(food.servings).serving);
  const serving = servings.find(s => ["g", "ml"].includes(String(s.metric_serving_unit).toLowerCase())
    && (number(s.metric_serving_amount) ?? 0) > 0);
  if (!serving || number(serving.calories) === null) return undefined;
  const basisUnit = String(serving.metric_serving_unit).toLowerCase();
  const factor = 100 / number(serving.metric_serving_amount)!;
  const scaled = (key: string) => number(serving[key]) === null ? null : number(serving[key])! * factor;
  return { id: `fs:${id}`, name: String(food.food_name), brand: food.brand_name || null, aliases: [],
    source: "FatSecret", sourceUrl: typeof food.food_url === "string" && /^https:\/\/(?:foods|www)\.fatsecret\.com\//.test(food.food_url) ? food.food_url : "https://platform.fatsecret.com/",
    basisUnit, portions: [{ id: "label-serving", label: String(serving.serving_description || "Label serving"),
      grams: basisUnit === "g" ? number(serving.metric_serving_amount) : null,
      ml: basisUnit === "ml" ? number(serving.metric_serving_amount) : null, source: "label" }],
    nutrients: { calories: scaled("calories"), protein: scaled("protein"), carbs: scaled("carbohydrate"),
      fat: scaled("fat"), fibre: scaled("fiber"), sugar: scaled("sugar"), sodium: scaled("sodium") } };
};
const fatGet = async (id: string) => mapFatSecret(await fatRequest("food/v6", { food_id: id }));
const fatSearch = async (query: string) => {
  if (!process.env.FATSECRET_CLIENT_ID || !process.env.FATSECRET_CLIENT_SECRET) return [];
  const result = await fatRequest("foods/search/v6", { search_expression: query, max_results: "5", page_number: "0" });
  const ids = list(object(result.foods_search).results ? object(object(result.foods_search).results).food : object(result.foods).food).map(f => String(f.food_id)).filter(id => /^\d{1,20}$/.test(id));
  return (await Promise.allSettled(ids.map(id => cached(`fs:${id}`, 5 * minute, () => fatGet(id)))))
    .flatMap(r => r.status === "fulfilled" && r.value ? [r.value] : []);
};

const nxHeaders = () => ({ "x-app-id": process.env.NUTRITIONIX_APP_ID!, "x-app-key": process.env.NUTRITIONIX_APP_KEY! });
export const mapNutritionix = (food: Json): Food | undefined => {
  const id = String(food.nix_item_id ?? "");
  const grams = number(food.serving_weight_grams);
  if (!/^[a-f0-9]{24}$/i.test(id) || !grams || number(food.nf_calories) === null || !food.food_name) return undefined;
  const scale = (key: string) => number(food[key]) === null ? null : number(food[key])! * 100 / grams;
  return { id: `nx:${id.toLowerCase()}`, name: String(food.food_name), brand: food.brand_name || null,
    aliases: [], source: "Nutritionix", sourceUrl: "https://www.nutritionix.com/",
    basisUnit: "g", portions: [{ id: "label-serving", label: `${food.serving_qty ?? 1} ${food.serving_unit ?? "serving"}`,
      grams, source: "label" }],
    nutrients: { calories: scale("nf_calories"), protein: scale("nf_protein"), carbs: scale("nf_total_carbohydrate"),
      fat: scale("nf_total_fat"), fibre: scale("nf_dietary_fiber"), sugar: scale("nf_sugars"), sodium: scale("nf_sodium") } };
};
const nxGet = async (id: string) => {
  const data = await request(url("https://trackapi.nutritionix.com/v2/search/item", { nix_item_id: id }), { headers: nxHeaders() });
  return list(data.foods).map(mapNutritionix).find(Boolean);
};
const nxSearch = async (query: string) => {
  if (!process.env.NUTRITIONIX_APP_ID || !process.env.NUTRITIONIX_APP_KEY) return [];
  const result = await request(url("https://trackapi.nutritionix.com/v2/search/instant", { query }), { headers: nxHeaders() });
  const ids = list(result.branded).slice(0, 5).map(f => String(f.nix_item_id)).filter(id => /^[a-f0-9]{24}$/i.test(id));
  return (await Promise.allSettled(ids.map(id => cached(`nx:${id}`, 5 * minute, () => nxGet(id)))))
    .flatMap(r => r.status === "fulfilled" && r.value ? [r.value] : []);
};

const fdcNutrients: Record<number, string> = { 1008: "calories", 1003: "protein", 1005: "carbs", 1004: "fat",
  2047: "calories", 2048: "calories", 1079: "fibre", 2000: "sugar", 1093: "sodium", 1258: "saturatedFat", 1087: "calcium", 1089: "iron" };
export const mapFdc = (food: Json): Food | undefined => {
  const id = String(food.fdcId ?? "");
  if (!/^\d{1,12}$/.test(id) || !food.description) return undefined;
  // Branded records can be expressed per 100 ml. Honor the explicit basis.
  const unit = String(food.servingSizeUnit ?? "").toLowerCase();
  if (food.dataType === "Branded" && !["g", "ml"].includes(unit)) return undefined;
  const nutrients: Record<string, number | null> = {};
  for (const item of list(food.foodNutrients)) {
    const key = fdcNutrients[Number(item.nutrientId ?? object(item.nutrient).id)];
    if (key) nutrients[key] = number(item.value ?? item.amount);
  }
  if (nutrients.calories == null) return undefined;
  return { id: `fdc:${id}`, name: String(food.description), brand: food.brandName || food.brandOwner || null,
    barcode: food.gtinUpc || null, aliases: [], source: "USDA FoodData Central",
    sourceUrl: `https://fdc.nal.usda.gov/food-details/${id}/nutrients`,
    basisUnit: unit === "ml" ? "ml" : "g", nutrients, portions: [] };
};
const fdcSearch = async (query: string) => {
  if (!process.env.FDC_API_KEY) return [];
  const data = await request(url("https://api.nal.usda.gov/fdc/v1/foods/search", {
    api_key: process.env.FDC_API_KEY, query, pageSize: "8",
  }));
  return list(data.foods).map(mapFdc).filter((food): food is Food => !!food);
};

export const searchExternalFoods = async (query: string): Promise<Food[]> => {
  if (query.trim().length < 3) return [];
  return cached(`search:${query.trim().toLowerCase()}`, 5 * minute, async () => {
    const results = await Promise.allSettled([offSearch(query), fatSearch(query), nxSearch(query), fdcSearch(query)]);
    return results.flatMap(result => result.status === "fulfilled" ? result.value : []);
  });
};
export const findExternalFood = async (id: string): Promise<Food | undefined> => {
  if (!/^(?:off:\d{8,14}|fs:\d{1,20}|nx:[a-f0-9]{24}|fdc:\d{1,12})$/i.test(id)) return undefined;
  return cached(id, 5 * minute, async () => {
    const [provider, key] = id.split(":");
    if (provider === "off") {
      const data = await request(url(`https://world.openfoodfacts.org/api/v2/product/${key}.json`, { fields: offFields }));
      return mapOpenFoodFacts({ ...object(data.product), code: key });
    }
    if (provider === "fs" && process.env.FATSECRET_CLIENT_ID && process.env.FATSECRET_CLIENT_SECRET) return fatGet(key);
    if (provider === "nx" && process.env.NUTRITIONIX_APP_ID && process.env.NUTRITIONIX_APP_KEY) return nxGet(key);
    if (provider === "fdc" && process.env.FDC_API_KEY) {
      return mapFdc(await request(url(`https://api.nal.usda.gov/fdc/v1/food/${key}`, { api_key: process.env.FDC_API_KEY })));
    }
    return undefined;
  }).catch(() => undefined);
};
