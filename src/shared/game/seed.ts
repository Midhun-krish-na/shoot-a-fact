export type SeededRng = {
  next: () => number; // [0, 1)
  nextInt: (minInclusive: number, maxInclusive: number) => number;
  pick: <T>(items: readonly T[]) => T;
  shuffle: <T>(items: readonly T[]) => T[];
};

export function getUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function deriveSeedFromDate(dateKey: string, salt = 'shoot-a-fact-v1'): number {
  const input = `${salt}:${dateKey}`;
  let hash = 2166136261 >>> 0;

  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  return hash >>> 0;
}

export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (minInclusive: number, maxInclusive: number): number => {
    const low = Math.ceil(Math.min(minInclusive, maxInclusive));
    const high = Math.floor(Math.max(minInclusive, maxInclusive));
    if (high <= low) {
      return low;
    }
    return low + Math.floor(next() * (high - low + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Cannot pick an element from an empty array.');
    }
    const index = Math.floor(next() * items.length);
    const chosen = items.at(index);
    if (chosen === undefined) {
      throw new Error('Failed to pick element from array.');
    }
    return chosen;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = nextInt(0, i);
      const itemI = copy.at(i);
      const itemJ = copy.at(j);
      if (itemI !== undefined && itemJ !== undefined) {
        copy[i] = itemJ;
        copy[j] = itemI;
      }
    }
    return copy;
  };

  return { next, nextInt, pick, shuffle };
}