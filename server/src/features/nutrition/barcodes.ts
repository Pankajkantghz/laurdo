// GTINs are strings: leading zeroes are significant in catalog lookups.
export const isFoodBarcode = (value: string) => /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value);

const validCheckDigit = (value: string) => {
  let sum = 0;
  for (let i = value.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) {
    sum += Number(value[i]) * weight;
  }
  return (10 - sum % 10) % 10 === Number(value.at(-1));
};

export const barcodeVariants = (value: string): string[] => {
  if (!isFoodBarcode(value)) return [];
  const variants = new Set([value]);
  if (value.length === 12) variants.add(`0${value}`);
  if (value.length === 13 && value.startsWith("0")) variants.add(value.slice(1));
  if (value.length === 14 && value.startsWith("0")) {
    variants.add(value.slice(1));
    if (value.startsWith("00")) variants.add(value.slice(2));
  }
  // UPC-E can be represented as UPC-A in product catalogs.
  if (value.length === 8 && /^[01]/.test(value)) {
    const [system, a, b, c, d, e, f, check] = value;
    const body = Number(f) <= 2 ? `${a}${b}${f}0000${c}${d}${e}`
      : f === "3" ? `${a}${b}${c}00000${d}${e}`
      : f === "4" ? `${a}${b}${c}${d}00000${e}`
      : `${a}${b}${c}${d}${e}0000${f}`;
    const expanded = `${system}${body}${check}`;
    if (validCheckDigit(expanded)) { variants.add(expanded); variants.add(`0${expanded}`); }
  }
  return [...variants];
};
