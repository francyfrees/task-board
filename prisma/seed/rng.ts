export type Rng = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  shuffle: <T>(items: readonly T[]) => T[];
  chance: (probability: number) => boolean;
  dateBetween: (start: Date, end: Date) => Date;
};

/** mulberry32：小而稳定，保证每次生成的内容一致。 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number =>
    Math.floor(next() * (max - min + 1)) + min;

  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)]!;

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  };

  const chance = (probability: number): boolean => next() < probability;

  const dateBetween = (start: Date, end: Date): Date => {
    if (end.getTime() <= start.getTime()) {
      return new Date(start.getTime());
    }
    return new Date(start.getTime() + Math.floor(next() * (end.getTime() - start.getTime())));
  };

  return { next, int, pick, shuffle, chance, dateBetween };
}
