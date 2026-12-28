/** Keep common possessives and punctuation consistent across both catalogs. */
export const normalizeSearchText = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/[’']/gu, "");
export const searchTerms = (value: string) => normalizeSearchText(value).match(/[\p{L}\p{N}]+/gu) ?? [];
