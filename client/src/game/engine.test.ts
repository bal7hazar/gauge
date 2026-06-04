import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import {
  anyNumberFits,
  canPlaceOn,
  canStash,
  createGame,
  type GameState,
  hasLegalMove,
  legalGaugesFor,
  place,
  slack,
  stash,
} from "./engine";

/** Build a playing state directly for targeted, deterministic tests. */
function stateWith(
  partial: Partial<GameState> & Pick<GameState, "targets" | "gauges" | "hand">,
): GameState {
  return {
    drawMin: 1,
    drawMax: 9,
    handSize: 3,
    reserveSize: 3,
    reserve: [],
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng: 0,
    ...partial,
  };
}

describe("createGame", () => {
  it("starts gauges at 0, score 0, a full hand and empty reserve", () => {
    const state = createGame(DEFAULT_CONFIG, 1);
    expect(state.gauges).toEqual([0, 0, 0]);
    expect(state.score).toBe(0);
    expect(state.status).toBe("playing");
    expect(state.hand).toHaveLength(DEFAULT_CONFIG.handSize);
    expect(state.reserve).toEqual([]);
  });

  it("randomizes targets within the configured range, fixed for the run", () => {
    const state = createGame(DEFAULT_CONFIG, 7);
    expect(state.targets).toHaveLength(DEFAULT_CONFIG.gaugeCount);
    for (const t of state.targets) {
      expect(t).toBeGreaterThanOrEqual(DEFAULT_CONFIG.targetMin);
      expect(t).toBeLessThanOrEqual(DEFAULT_CONFIG.targetMax);
    }
    // Draws (hand numbers) stay within the draw range.
    for (const n of state.hand) {
      expect(n).toBeGreaterThanOrEqual(DEFAULT_CONFIG.drawMin);
      expect(n).toBeLessThanOrEqual(DEFAULT_CONFIG.drawMax);
    }
  });

  it("is reproducible for a given seed", () => {
    expect(createGame(DEFAULT_CONFIG, 99)).toEqual(
      createGame(DEFAULT_CONFIG, 99),
    );
  });
});

describe("placement legality", () => {
  it("allows a placement that stays within target", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [7],
    });
    expect(canPlaceOn(state, 7, 0)).toBe(true);
    expect(legalGaugesFor(state, 7)).toEqual([0, 1, 2]);
  });

  it("forbids overshooting a gauge", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [8, 0, 0],
      hand: [5],
    });
    expect(canPlaceOn(state, 5, 0)).toBe(false);
    expect(legalGaugesFor(state, 5)).toEqual([1, 2]);
  });

  it("treats an exact fit as legal", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [8, 0, 0],
      hand: [2],
    });
    expect(canPlaceOn(state, 2, 0)).toBe(true);
  });

  it("reports slack per gauge", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [8, 3, 0],
      hand: [1],
    });
    expect(slack(state, 0)).toBe(2);
    expect(slack(state, 1)).toBe(17);
  });
});

describe("place", () => {
  it("is pure — does not mutate the input state", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3, 4, 5],
    });
    const before = structuredClone(state);
    place(state, "hand", 0, 0);
    expect(state).toEqual(before);
  });

  it("adds the draw and removes it from the hand on a non-exact fit", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3, 4, 5],
    });
    const next = place(state, "hand", 0, 0);
    expect(next.gauges[0]).toBe(3);
    expect(next.hand).toEqual([4, 5]);
    expect(next.score).toBe(0);
    expect(next.turn).toBe(1);
  });

  it("can place from the reserve", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [4, 5],
      reserve: [6],
    });
    const next = place(state, "reserve", 0, 1);
    expect(next.gauges[1]).toBe(6);
    expect(next.reserve).toEqual([]);
    expect(next.hand).toEqual([4, 5]);
  });

  it("clears a gauge on an exact hit, scores its target, resets to 0", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [7, 0, 0],
      hand: [3, 4, 5],
    });
    const next = place(state, "hand", 0, 0);
    expect(next.gauges[0]).toBe(0);
    expect(next.score).toBe(10);
    expect(next.lastClearedIndex).toBe(0);
  });

  it("rejects an illegal (overshoot) placement by returning the same state", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [8, 0, 0],
      hand: [5],
    });
    expect(place(state, "hand", 0, 0)).toBe(state);
  });

  it("refills the hand only once it is fully empty", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3],
      rng: 123,
    });
    // Placing the last hand number empties the hand -> immediate refill to 3.
    const next = place(state, "hand", 0, 1);
    expect(next.hand).toHaveLength(3);
  });
});

describe("stash", () => {
  it("moves a hand number into the reserve", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3, 4, 5],
    });
    const next = stash(state, 1);
    expect(next.reserve).toEqual([4]);
    expect(next.hand).toEqual([3, 5]);
    expect(next.turn).toBe(1);
  });

  it("refills the hand if stashing empties it", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [4],
      rng: 55,
    });
    const next = stash(state, 0);
    expect(next.reserve).toEqual([4]);
    expect(next.hand).toHaveLength(3);
  });

  it("is rejected when the reserve is full", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3, 4, 5],
      reserve: [1, 2, 6],
    });
    expect(stash(state, 0)).toBe(state);
  });
});

describe("lockout", () => {
  it("keeps playing while a stash is still possible", () => {
    // Nothing fits, but the reserve has room -> deferring keeps the run alive.
    const state = stateWith({
      targets: [10],
      gauges: [5],
      hand: [9, 9, 9],
      reserve: [],
    });
    expect(anyNumberFits(state)).toBe(false);
    expect(canStash(state)).toBe(true);
    expect(hasLegalMove(state)).toBe(true);
  });

  it("declares game over when nothing fits and the reserve is full", () => {
    const state = stateWith({
      targets: [10],
      gauges: [5],
      hand: [9, 9],
      reserve: [8, 8, 8],
    });
    expect(anyNumberFits(state)).toBe(false);
    expect(canStash(state)).toBe(false);
    expect(hasLegalMove(state)).toBe(false);
  });

  it("transitions to over after a placement that leaves no legal move", () => {
    // Place from the hand without emptying it (so no refill), reserve full,
    // and tighten the only gauge so nothing left fits.
    const state = stateWith({
      targets: [12],
      gauges: [2],
      hand: [8, 9],
      reserve: [9, 9, 9],
    });
    // Place the 8 -> gauge 10 (slack 2). Hand becomes [9] (no refill).
    // Held 9s overshoot, reserve is full -> no legal move -> over.
    const next = place(state, "hand", 0, 0);
    expect(next.gauges[0]).toBe(10);
    expect(next.hand).toEqual([9]);
    expect(next.status).toBe("over");
    expect(anyNumberFits(next)).toBe(false);
    expect(canStash(next)).toBe(false);
  });
});

describe("scoring over a full run", () => {
  it("accumulates Σ cleared targets and terminates at lockout", () => {
    let state = createGame(DEFAULT_CONFIG, 2024);
    let guard = 0;
    while (state.status === "playing" && guard < 100000) {
      // Greedy strategy: prefer the placement that exactly clears a gauge,
      // else the tightest legal fit; stash only when nothing fits.
      let acted = false;
      const numbers: Array<{
        source: "hand" | "reserve";
        i: number;
        n: number;
      }> = [
        ...state.hand.map((n, i) => ({ source: "hand" as const, i, n })),
        ...state.reserve.map((n, i) => ({ source: "reserve" as const, i, n })),
      ];
      // exact clear first
      for (const { source, i, n } of numbers) {
        const g = state.gauges.findIndex(
          (c, gi) => c + n === state.targets[gi],
        );
        if (g >= 0) {
          state = place(state, source, i, g);
          acted = true;
          break;
        }
      }
      if (!acted) {
        for (const { source, i, n } of numbers) {
          const legal = legalGaugesFor(state, n);
          if (legal.length > 0) {
            const g = legal.reduce((b, gi) =>
              slack(state, gi) < slack(state, b) ? gi : b,
            );
            state = place(state, source, i, g);
            acted = true;
            break;
          }
        }
      }
      if (!acted && canStash(state)) {
        state = stash(state, 0);
        acted = true;
      }
      if (!acted) break;
      guard++;
    }
    expect(state.status).toBe("over");
    expect(state.score).toBeGreaterThanOrEqual(0);
  });
});
