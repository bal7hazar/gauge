import type { GaugeConfig } from "./config";
import { nextInt, type RngState, seedRng } from "./rng";

export type GameStatus = "playing" | "over";

export interface GameState {
  /** Inclusive draw bounds, carried so the reducer stays self-contained. */
  drawMin: number;
  drawMax: number;
  /** Fixed target of each gauge. */
  targets: number[];
  /** Current sum of each gauge; starts at 0, resets to 0 on a clear. */
  gauges: number[];
  /** The number drawn this turn, waiting to be placed. */
  draw: number;
  /** Σ of the targets of all gauges cleared so far (CONTEXT.md §5). */
  score: number;
  /** Number of placements made so far (survival length). */
  turn: number;
  /** Index cleared by the most recent placement, for UI feedback. */
  lastClearedIndex: number | null;
  status: GameStatus;
  rng: RngState;
}

/** Indices of gauges that can legally accept `draw` (current + draw <= target). */
export function legalGauges(state: GameState): number[] {
  const indices: number[] = [];
  for (let i = 0; i < state.gauges.length; i++) {
    if (state.gauges[i] + state.draw <= state.targets[i]) {
      indices.push(i);
    }
  }
  return indices;
}

/** Whether the current draw can be legally placed on the given gauge. */
export function canPlace(state: GameState, index: number): boolean {
  return state.gauges[index] + state.draw <= state.targets[index];
}

/** Remaining capacity (slack) of a gauge — the whole skill is managing this. */
export function slack(state: GameState, index: number): number {
  return state.targets[index] - state.gauges[index];
}

/** Start a fresh run: all gauges at 0, score 0, first number drawn. */
export function createGame(config: GaugeConfig, seed: number): GameState {
  const [draw, rng] = nextInt(seedRng(seed), config.drawMin, config.drawMax);
  return {
    drawMin: config.drawMin,
    drawMax: config.drawMax,
    targets: [...config.targets],
    gauges: config.targets.map(() => 0),
    draw,
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng,
  };
}

/**
 * Place the current draw on `index`, returning the next state.
 *
 * Pure: never mutates `state`. Illegal placements (overshoot, wrong status)
 * are rejected by returning the input state unchanged.
 */
export function place(state: GameState, index: number): GameState {
  if (state.status !== "playing" || !canPlace(state, index)) {
    return state;
  }

  const gauges = [...state.gauges];
  const filled = gauges[index] + state.draw;

  let score = state.score;
  let lastClearedIndex: number | null = null;
  if (filled === state.targets[index]) {
    // Exact hit: clear the gauge, score its target, reset to 0.
    score += state.targets[index];
    gauges[index] = 0;
    lastClearedIndex = index;
  } else {
    gauges[index] = filled;
  }

  const [draw, rng] = nextInt(state.rng, state.drawMin, state.drawMax);
  const next: GameState = {
    ...state,
    gauges,
    draw,
    score,
    turn: state.turn + 1,
    lastClearedIndex,
    rng,
  };

  // Lockout: the new draw fits nowhere -> the run ends.
  if (legalGauges(next).length === 0) {
    next.status = "over";
  }
  return next;
}
