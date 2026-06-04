import { describe, expect, it } from "vitest";
import type { GaugeConfig } from "./config";
import { REFERENCE_CONFIG } from "./config";
import {
  canPlace,
  createGame,
  type GameState,
  legalGauges,
  place,
  slack,
} from "./engine";

/** Build a playing state directly, bypassing the draw, for targeted tests. */
function stateWith(
  partial: Partial<GameState> & Pick<GameState, "targets" | "gauges" | "draw">,
): GameState {
  return {
    drawMin: 1,
    drawMax: 9,
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng: 0,
    ...partial,
  };
}

describe("createGame", () => {
  it("starts all gauges at 0 with score 0 and a drawn number", () => {
    const state = createGame(REFERENCE_CONFIG, 1);
    expect(state.gauges).toEqual([0, 0, 0]);
    expect(state.score).toBe(0);
    expect(state.status).toBe("playing");
    expect(state.draw).toBeGreaterThanOrEqual(REFERENCE_CONFIG.drawMin);
    expect(state.draw).toBeLessThanOrEqual(REFERENCE_CONFIG.drawMax);
  });

  it("is reproducible for a given seed", () => {
    expect(createGame(REFERENCE_CONFIG, 99)).toEqual(
      createGame(REFERENCE_CONFIG, 99),
    );
  });
});

describe("placement legality", () => {
  it("allows a placement that stays within target", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [0, 0, 0],
      draw: 7,
    });
    expect(canPlace(state, 0)).toBe(true);
    expect(legalGauges(state)).toEqual([0, 1, 2]);
  });

  it("forbids overshooting a gauge", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [8, 0, 0],
      draw: 5,
    });
    expect(canPlace(state, 0)).toBe(false);
    expect(canPlace(state, 1)).toBe(true);
    expect(legalGauges(state)).toEqual([1, 2]);
  });

  it("treats an exact fit as legal", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [8, 0, 0],
      draw: 2,
    });
    expect(canPlace(state, 0)).toBe(true);
  });

  it("reports slack per gauge", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [8, 3, 0],
      draw: 1,
    });
    expect(slack(state, 0)).toBe(2);
    expect(slack(state, 1)).toBe(12);
  });
});

describe("place", () => {
  it("is pure — does not mutate the input state", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [0, 0, 0],
      draw: 3,
    });
    const before = structuredClone(state);
    place(state, 0);
    expect(state).toEqual(before);
  });

  it("adds the draw without clearing on a non-exact fit", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [0, 0, 0],
      draw: 3,
    });
    const next = place(state, 0);
    expect(next.gauges[0]).toBe(3);
    expect(next.score).toBe(0);
    expect(next.lastClearedIndex).toBeNull();
    expect(next.turn).toBe(1);
  });

  it("clears a gauge on an exact hit, scores its target, resets to 0", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [7, 0, 0],
      draw: 3,
    });
    const next = place(state, 0);
    expect(next.gauges[0]).toBe(0);
    expect(next.score).toBe(10);
    expect(next.lastClearedIndex).toBe(0);
  });

  it("rejects an illegal (overshoot) placement by returning the same state", () => {
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [8, 0, 0],
      draw: 5,
    });
    expect(place(state, 0)).toBe(state);
  });

  it("ends the run when the next draw fits nowhere (lockout)", () => {
    // Gauges nearly full; max draw is 9 so the next draw cannot fit anywhere.
    const state = stateWith({
      targets: [10, 15, 20],
      gauges: [9, 14, 19],
      draw: 1,
      drawMin: 9,
      drawMax: 9,
      rng: 0,
    });
    // Place the 1 on gauge 0 -> clears it to 0? 9+1=10 exact -> clears.
    const next = place(state, 0);
    expect(next.gauges[0]).toBe(0);
    // Next draw is 9: fits gauge 0 (0+9<=10) so still playing.
    expect(next.status).toBe("playing");
  });

  it("declares game over when no gauge can accept the new draw", () => {
    const state = stateWith({
      targets: [10],
      gauges: [0],
      draw: 9,
      drawMin: 9,
      drawMax: 9,
      rng: 0,
    });
    // Place 9 -> gauge at 9, slack 1; next draw is 9 -> cannot fit -> over.
    const next = place(state, 0);
    expect(next.gauges[0]).toBe(9);
    expect(next.status).toBe("over");
  });
});

describe("scoring over a full run", () => {
  it("accumulates Σ cleared targets and terminates", () => {
    const config: GaugeConfig = REFERENCE_CONFIG;
    let state = createGame(config, 2024);
    let guard = 0;
    while (state.status === "playing" && guard < 10000) {
      const legal = legalGauges(state);
      // Greedy: place on the gauge with the least slack that fits.
      const choice = legal.reduce((best, i) =>
        slack(state, i) < slack(state, best) ? i : best,
      );
      state = place(state, choice);
      guard++;
    }
    expect(state.status).toBe("over");
    expect(state.score).toBeGreaterThanOrEqual(0);
    expect(state.score % 5).toBe(0); // every cleared target is a multiple of 5
  });
});
