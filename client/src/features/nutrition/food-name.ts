/** Split catalog descriptions for display without changing the searchable source name. */
export const normalizeFoodSearch = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/[’']/gu, "").trim();

export const foodDisplayName = (name: string, brand?: string | null) => {
  const clean = (text: string) => {
    const value = text.trim().replace(/\s+/g, " ");
    // Branded catalog descriptions are often entirely uppercase.
    if (/[A-Z]/.test(value) && !/[a-z]/.test(value)) {
      const lower = value.toLocaleLowerCase();
      return lower.charAt(0).toLocaleUpperCase() + lower.slice(1);
    }
    return value;
  };
  const parts = name.split(",").map(clean).filter(Boolean);
  const genericCategories = new Set(["babyfood", "beverages", "snacks", "fast foods", "restaurant foods", "cereals ready-to-eat"]);
  if (parts.length > 1 && (genericCategories.has(parts[0].toLocaleLowerCase()) || (brand && parts[0].toLocaleLowerCase() === brand.trim().toLocaleLowerCase()))) {
    const specificName = parts.slice(1, 3).join(", ");
    return {
      name: specificName.charAt(0).toLocaleUpperCase() + specificName.slice(1),
      description: [parts[0], ...parts.slice(3)].join(", "),
    };
  }
  return { name: parts[0] || name, description: parts.slice(1).join(", ") };
};
