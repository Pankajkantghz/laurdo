export type RecipeDraft = {
  name: string; servings: number; instructions: string[];
  ingredients: { original: string; foodId: string; servingId: string; quantity: number }[];
};
const grams = (foodId: string, quantity: number, original: string) => ({ foodId, quantity, original, servingId: "g" });

// The listed gram amounts are the recipe itself; all nutrition comes from these USDA entries.
export const suggestedRecipes: RecipeDraft[] = [
  { name: "Besan chilla", servings: 1, instructions: ["Mix the chickpea flour and onion with water.", "Cook on a non-stick pan until done."], ingredients: [grams("174288", 60, "60 g chickpea flour"), grams("170000", 30, "30 g onion")] },
  { name: "Soya egg bhurji", servings: 1, instructions: ["Combine cooked soybeans, chopped cooked egg and onion."], ingredients: [grams("174299", 80, "80 g cooked soybeans"), grams("173424", 50, "50 g hard-boiled egg"), grams("170000", 20, "20 g onion")] },
  { name: "Mung chana chaat", servings: 1, instructions: ["Mix the cooked mung beans and chickpeas with lemon juice."], ingredients: [grams("174257", 80, "80 g cooked mung beans"), grams("173800", 70, "70 g cooked chickpeas"), grams("167747", 10, "10 g lemon juice")] },
  { name: "Egg toast", servings: 1, instructions: ["Serve the hard-boiled egg with toasted bread."], ingredients: [grams("173424", 50, "50 g hard-boiled egg"), grams("174925", 30, "30 g toasted bread")] },
  { name: "Dal roti bowl", servings: 1, instructions: ["Serve cooked lentils with roti."], ingredients: [grams("172421", 100, "100 g cooked lentils"), grams("171844", 68, "68 g roti")] },
  { name: "Banana shake", servings: 1, instructions: ["Blend the banana with the milk."], ingredients: [grams("173944", 118, "118 g banana"), grams("171265", 200, "200 g whole milk")] },
];
