// Keep each source's ordering stable across pages while exposing all sources.
export const interleaveSearchResults = <T>(...sources: T[][]): T[] => {
  const result: T[] = [];
  const length = Math.max(0, ...sources.map(source => source.length));
  for (let index = 0; index < length; index++) {
    for (const source of sources) if (index < source.length) result.push(source[index]);
  }
  return result;
};
