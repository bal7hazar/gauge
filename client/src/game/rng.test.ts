import { describe, expect, it } from "vitest";
import { nextFloat, nextInt, seedRng } from "./rng";

describe("rng", () => {
  it("is deterministic for a given seed", () => {
    const a = seedRng(42);
    const b = seedRng(42);
    expect(nextFloat(a)).toEqual(nextFloat(b));
  });

  it("produces different streams for different seeds", () => {
    const [va] = nextFloat(seedRng(1));
    const [vb] = nextFloat(seedRng(2));
    expect(va).not.toEqual(vb);
  });

  it("returns floats in [0, 1)", () => {
    let state = seedRng(7);
    for (let i = 0; i < 1000; i++) {
      const [value, next] = nextFloat(state);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      state = next;
    }
  });

  it("returns integers within the inclusive range", () => {
    let state = seedRng(123);
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const [value, next] = nextInt(state, 1, 15);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(15);
      seen.add(value);
      state = next;
    }
    // Over many draws the full [1, 15] range should appear.
    expect(seen.size).toBe(15);
  });
});
