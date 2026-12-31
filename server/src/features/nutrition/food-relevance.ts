import { normalizeSearchText, searchTerms } from "./search-text.js";

type SearchableFood = { id: string; name: string; aliases: string[]; brand?: string | null; barcode?: string | null };

const singular = (word: string) => {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith("es") && /(?:ch|sh|ss|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
};

const equivalent = (a: string, b: string) => singular(a) === singular(b);
const sequenceAt = (words: string[], terms: string[], start: number) =>
  terms.every((term, index) => equivalent(words[start + index] ?? "", term));
const covers = (words: string[], terms: string[]) => terms.every(term => words.some(word => equivalent(word, term)));
const prefixCovers = (words: string[], terms: string[]) => terms.every(term => words.some(word => word.startsWith(term)));

/** Smaller values are better. A brand mention must not outrank a food-name match. */
export const foodRelevance = (food: SearchableFood, query: string) => {
  const terms = searchTerms(query);
  if (!terms.length) return Number.MAX_SAFE_INTEGER;
  if (food.barcode && terms.join("") === food.barcode) return -1;
  const name = searchTerms(food.name);
  const aliases = food.aliases.map(searchTerms);
  const brand = searchTerms(food.brand ?? "");
  const all = [...name, ...brand];
  const phrase = (words: string[]) => words.length >= terms.length &&
    words.some((_, index) => index + terms.length <= words.length && sequenceAt(words, terms, index));
  const exact = (words: string[]) => words.length === terms.length && sequenceAt(words, terms, 0);

  let tier: number;
  if (exact(name)) tier = 0;
  else if (aliases.some(exact)) tier = 0;
  else if (sequenceAt(name, terms, 0)) tier = 2;
  else if (food.name.split(/[,;]/).some(part => exact(searchTerms(part)))) tier = 3;
  else if (phrase(name)) tier = 4;
  else if (covers(name, terms) && equivalent(name[0] ?? "", terms[0] ?? "")) tier = 5;
  else if (covers(name, terms)) tier = 6;
  else if (aliases.some(words => covers(words, terms))) tier = 7;
  else if (prefixCovers(name, terms)) tier = 8;
  else if (covers(all, terms)) tier = 9;
  else if (terms.every(term => normalizeSearchText(food.name).includes(term))) tier = 10;
  else tier = 11;

  // Within a tier, short, direct names are more useful than long composite dishes.
  return tier * 10000 + (food.brand ? 3000 : 0) + Math.min(name.length, 100) * 30 + Math.min(food.name.length, 299);
};

export const compareFoodRelevance = (a: SearchableFood, b: SearchableFood, query: string) =>
  foodRelevance(a, query) - foodRelevance(b, query) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
