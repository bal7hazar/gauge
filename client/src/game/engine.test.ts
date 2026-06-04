import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import {
  canPlaceOn,
  createGame,
  type GameState,
  hasLegalMove,
  legalGaugesFor,
  place,
  slack,
} from "./engine";

/** Build a playing state directly for targeted, deterministic tests. */
function stateWith(
  partial: Partial<GameState> & Pick<GameState, "targets" | "gauges" | "hand">,
): GameState {
  return {
    drawMin: 1,
    drawMax: 9,
    targetMin: 10,
    targetMax: 30,
    handSize: 3,
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng: 0,
    ...partial,
  };
}

describe("createGame", () => {
  it("starts gauges at 0, score 0, and a full hand", () => {
    const state = createGame(DEFAULT_CONFIG, 1);
    expect(state.gauges).toEqual([0, 0, 0]);
    expect(state.score).toBe(0);
    expect(state.status).toBe("playing");
    expect(state.hand).toHaveLength(DEFAULT_CONFIG.handSize);
  });

  it("randomizes targets within the configured range", () => {
    const state = createGame(DEFAULT_CONFIG, 7);
    expect(state.targets).toHaveLength(DEFAULT_CONFIG.gaugeCount);
    for (const t of state.targets) {
      expect(t).toBeGreaterThanOrEqual(DEFAULT_CONFIG.targetMin);
      expect(t).toBeLessThanOrEqual(DEFAULT_CONFIG.targetMax);
    }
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
    place(state, 0, 0);
    expect(state).toEqual(before);
  });

  it("adds the draw and removes it from the hand on a non-exact fit", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3, 4, 5],
    });
    const next = place(state, 0, 0);
    expect(next.gauges[0]).toBe(3);
    expect(next.hand).toEqual([4, 5]);
    expect(next.score).toBe(0);
    expect(next.turn).toBe(1);
  });

  it("rejects an illegal (overshoot) placement by returning the same state", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [8, 0, 0],
      hand: [5],
    });
    expect(place(state, 0, 0)).toBe(state);
  });

  it("refills the hand only once it is fully empty", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [0, 0, 0],
      hand: [3],
      rng: 123,
    });
    const next = place(state, 0, 1);
    expect(next.hand).toHaveLength(3);
  });
});

describe("clear spawns a fresh gauge", () => {
  it("scores the target, resets the sum to 0, and draws a new target", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [7, 0, 0],
      hand: [3, 4, 5],
      targetMin: 25,
      targetMax: 25, // deterministic: the fresh target must be exactly 25
      rng: 0,
    });
    const next = place(state, 0, 0);
    expect(next.score).toBe(10); // scored the cleared target, not the new one
    expect(next.gauges[0]).toBe(0); // fresh gauge starts empty
    expect(next.targets[0]).toBe(25); // replaced by a new gauge of a new size
    expect(next.lastClearedIndex).toBe(0);
  });

  it("keeps the new target within the configured range", () => {
    const state = stateWith({
      targets: [10, 20, 30],
      gauges: [9, 0, 0],
      hand: [1, 4, 5],
      rng: 999,
    });
    const next = place(state, 0, 0);
    expect(next.targets[0]).toBeGreaterThanOrEqual(state.targetMin);
    expect(next.targets[0]).toBeLessThanOrEqual(state.targetMax);
    // The other gauges are untouched.
    expect(next.targets.slice(1)).toEqual([20, 30]);
  });
});

describe("lockout", () => {
  it("has a legal move whenever any hand number fits any gauge", () => {
    const state = stateWith({
      targets: [10, 20],
      gauges: [5, 5],
      hand: [9, 9, 9],
    });
    // 5 + 9 = 14 > 10 (no), but 5 + 9 = 14 <= 20 (yes on gauge 1).
    expect(hasLegalMove(state)).toBe(true);
  });

  it("is over when no hand number fits any gauge (no deferral possible)", () => {
    const state = stateWith({ targets: [10], gauges: [5], hand: [9, 9, 9] });
    expect(hasLegalMove(state)).toBe(false);
  });

  it("transitions to over after a placement that leaves no legal move", () => {
    // Two gauges; place to tighten the only viable one so nothing left fits.
    const state = stateWith({
      targets: [12, 12],
      gauges: [2, 4],
      hand: [8, 9],
    });
    // Place the 8 on gauge 0 -> 10 (slack 2). Hand becomes [9]; gauge 1 slack 8.
    // 9 overshoots both (10+9, 4+9>12... 4+9=13>12). No legal move -> over.
    const next = place(state, 0, 0);
    expect(next.gauges[0]).toBe(10);
    expect(next.hand).toEqual([9]);
    expect(next.status).toBe("over");
  });

  it("can never be locked out right after a clear (fresh gauge at 0)", () => {
    const state = stateWith({
      targets: [10, 12, 12],
      gauges: [9, 4, 4],
      hand: [1, 9, 9],
      rng: 3,
    });
    // Place the 1 on gauge 0 -> exact 10 -> clears -> fresh gauge at 0.
    const next = place(state, 0, 0);
    expect(next.gauges[0]).toBe(0);
    // A gauge at 0 accepts any draw (max 9 <= min target 10), so still alive.
    expect(next.status).toBe("playing");
  });
});

describe("scoring over a full run", () => {
  it("accumulates Σ cleared targets and terminates at lockout", () => {
    let state = createGame(DEFAULT_CONFIG, 2024);
    let guard = 0;
    while (state.status === "playing" && guard < 100000) {
      // Greedy: prefer an exact clear, else the tightest legal fit.
      let acted = false;
      for (let i = 0; i < state.hand.length && !acted; i++) {
        const n = state.hand[i];
        const exact = state.gauges.findIndex(
          (c, gi) => c + n === state.targets[gi],
        );
        if (exact >= 0) {
          state = place(state, i, exact);
          acted = true;
        }
      }
      for (let i = 0; i < state.hand.length && !acted; i++) {
        const legal = legalGaugesFor(state, state.hand[i]);
        if (legal.length > 0) {
          const g = legal.reduce((b, gi) =>
            slack(state, gi) < slack(state, b) ? gi : b,
          );
          state = place(state, i, g);
          acted = true;
        }
      }
      if (!acted) break;
      guard++;
    }
    expect(state.status).toBe("over");
    expect(state.score).toBeGreaterThanOrEqual(0);
  });
});
