/**
 * Seedable, pure pseudo-random number generator (mulberry32).
 *
 * The whole game logic stays pure and reproducible: the RNG state is a single
 * 32-bit integer threaded through the game state, so replaying the same seed
 * reproduces the same draw sequence. This is also what makes the logic trivial
 * to port to an on-chain/Dojo context later (CONTEXT.md §8).
 */
export type RngState = number;

/** Derive an initial RNG state from an arbitrary seed value. */
export function seedRng(seed: number): RngState {
  return seed | 0;
}

/** Advance the RNG, returning a float in [0, 1) and the next state. */
export function nextFloat(state: RngState): [value: number, next: RngState] {
  const a = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, a];
}

/** Advance the RNG, returning an integer uniform in [min, max] inclusive. */
export function nextInt(
  state: RngState,
  min: number,
  max: number,
): [value: number, next: RngState] {
  const [value, next] = nextFloat(state);
  return [min + Math.floor(value * (max - min + 1)), next];
}
