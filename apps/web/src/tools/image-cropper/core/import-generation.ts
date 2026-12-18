/** A sequence token that invalidates every earlier read when it advances. */
export type ImportGeneration = {
  next: () => number;
  isCurrent: (token: number) => boolean;
};

export function createImportGeneration(): ImportGeneration {
  let generation = 0;

  return {
    next: () => {
      generation += 1;
      return generation;
    },
    isCurrent: (token) => token === generation,
  };
}
