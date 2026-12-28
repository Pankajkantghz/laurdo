export const priorityMicronutrientKeys = [
  "vitaminD", "vitaminB12", "folate", "iron", "calcium", "potassium", "sodium", "magnesium", "vitaminC", "zinc", "vitaminA",
] as const;
export const additionalMicronutrientKeys = [
  "vitaminB1", "vitaminB2", "vitaminB5", "vitaminB6", "vitaminE", "biotin", "niacin", "choline",
  "betaCarotene", "vitaminD2", "vitaminD3", "copper", "selenium", "iodine", "chromium", "manganese", "molybdenum", "cholesterol",
] as const;
export const micronutrientKeys = [...priorityMicronutrientKeys, ...additionalMicronutrientKeys] as const;
export type MicroKey = typeof micronutrientKeys[number];
export type MicroTarget = { value: number; label: "RDA" | "Reference" | "Limit" | "US RDA" | "US AI" };

// Adult US Dietary Reference Intakes. AI is used where an RDA is unavailable.
// https://www.nationalacademies.org/read/13050/chapter/24
export type AdditionalTarget = { value: number; label: "US RDA" | "US AI" };
export const additionalAdultTargets = (age: number | null | undefined, sex: string | null | undefined): Record<string, AdditionalTarget> => {
  if (typeof age !== "number" || age < 19 || (sex !== "MALE" && sex !== "FEMALE")) return {};
  const male = sex === "MALE";
  const rda = (value: number): AdditionalTarget => ({ value, label: "US RDA" });
  const ai = (value: number): AdditionalTarget => ({ value, label: "US AI" });
  return {
    vitaminB1: rda(male ? 1.2 : 1.1), vitaminB2: rda(male ? 1.3 : 1.1),
    vitaminB6: rda(age <= 50 ? 1.3 : male ? 1.7 : 1.5), vitaminB12: rda(2.4),
    vitaminE: rda(15), vitaminD: rda(age > 70 ? 20 : 15), vitaminB5: ai(5), biotin: ai(30), choline: ai(male ? 550 : 425),
    copper: rda(0.9), molybdenum: rda(45), selenium: rda(55), iodine: rda(150),
    chromium: ai(male ? age <= 50 ? 35 : 30 : age <= 50 ? 25 : 20), manganese: ai(male ? 2.3 : 1.8),
  };
};

// ICMR-NIN 2020 adult reference values published by FSSAI:
// https://www.fssai.gov.in/upload/advisories/2021/08/6109077a384adDirection_RDA_02_08_2021.pdf
// Vitamin A uses the NIH RAE reference, compatible with the USDA RAE values:
// https://ods.od.nih.gov/factsheets/VitaminA-HealthProfessional/
export const adultMicroTargets = (age: number | null | undefined, sex: string | null | undefined): Partial<Record<MicroKey, MicroTarget>> => {
  if (typeof age !== "number" || age < 19 || (sex !== "MALE" && sex !== "FEMALE")) return {};
  const male = sex === "MALE";
  return {
    calcium: { value: 1000, label: "RDA" },
    iron: { value: male ? 19 : 29, label: "RDA" },
    zinc: { value: male ? 17 : 13.2, label: "RDA" },
    magnesium: { value: male ? 440 : 370, label: "RDA" },
    potassium: { value: 3500, label: "Reference" },
    sodium: { value: 2000, label: "Limit" },
    vitaminA: { value: male ? 900 : 700, label: "US RDA" },
    vitaminC: { value: male ? 80 : 65, label: "RDA" },
  };
};

