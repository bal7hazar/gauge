import type { GaugeConfig } from "./config";
import { nextInt, type RngState, seedRng } from "./rng";

export type GameStatus = "playing" | "over";

export interface GameState {
  /** Inclusive draw bounds for hand numbers. */
  drawMin: number;
  drawMax: number;
  /** Inclusive bounds for a gauge target; a fresh one is drawn on each clear. */
  targetMin: number;
  targetMax: number;
  /** Hand size to refill to once empty. */
  handSize: number;
  /** Current target of each gauge; redrawn when that gauge is cleared. */
  targets: number[];
  /** Current sum of each gauge; starts at 0, resets to 0 on a clear. */
  gauges: number[];
  /** Numbers in hand; refills to handSize only once fully empty. */
  hand: number[];
  /** Σ of the targets of all gauges cleared so far (CONTEXT.md §5). */
  score: number;
  /** Number of actions taken so far (survival length). */
  turn: number;
  /** Index cleared by the most recent placement, for UI feedback. */
  lastClearedIndex: number | null;
  status: GameStatus;
  rng: RngState;
}

// --- pure helpers -----------------------------------------------------------

function removeAt<T>(arr: T[], index: number): T[] {
  return [...arr.slice(0, index), ...arr.slice(index + 1)];
}

/** Draw `count` integers uniform in [min, max], threading the RNG state. */
function drawMany(
  rng: RngState,
  count: number,
  min: number,
  max: number,
): [values: number[], next: RngState] {
  const values: number[] = [];
  let state = rng;
  for (let i = 0; i < count; i++) {
    const [value, next] = nextInt(state, min, max);
    values.push(value);
    state = next;
  }
  return [values, state];
}

/** Remaining capacity (slack) of a gauge — the whole skill is managing this. */
export function slack(state: GameState, index: number): number {
  return state.targets[index] - state.gauges[index];
}

/** Whether number `n` can legally land on gauge `index` (no overshoot). */
export function canPlaceOn(
  state: GameState,
  n: number,
  index: number,
): boolean {
  return state.gauges[index] + n <= state.targets[index];
}

/** Indices of gauges that can legally accept number `n`. */
export function legalGaugesFor(state: GameState, n: number): number[] {
  const indices: number[] = [];
  for (let i = 0; i < state.gauges.length; i++) {
    if (canPlaceOn(state, n, i)) indices.push(i);
  }
  return indices;
}

/** Whether any hand number fits any gauge — the only thing keeping the run alive. */
export function hasLegalMove(state: GameState): boolean {
  return state.hand.some((n) => legalGaugesFor(state, n).length > 0);
}

// --- transitions ------------------------------------------------------------

/** Refill the hand to handSize if (and only if) it is fully empty. */
function refill(state: GameState): GameState {
  if (state.hand.length > 0) return state;
  const [hand, rng] = drawMany(
    state.rng,
    state.handSize,
    state.drawMin,
    state.drawMax,
  );
  return { ...state, hand, rng };
}

/** Mark the run over if no legal placement remains. */
function settle(state: GameState): GameState {
  return hasLegalMove(state) ? state : { ...state, status: "over" };
}

/** Start a fresh run: random targets, all gauges at 0, full hand. */
export function createGame(config: GaugeConfig, seed: number): GameState {
  let rng = seedRng(seed);
  const [targets, afterTargets] = drawMany(
    rng,
    config.gaugeCount,
    config.targetMin,
    config.targetMax,
  );
  rng = afterTargets;
  const [hand, afterHand] = drawMany(
    rng,
    config.handSize,
    config.drawMin,
    config.drawMax,
  );
  rng = afterHand;

  return settle({
    drawMin: config.drawMin,
    drawMax: config.drawMax,
    targetMin: config.targetMin,
    targetMax: config.targetMax,
    handSize: config.handSize,
    targets,
    gauges: targets.map(() => 0),
    hand,
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng,
  });
}

/**
 * Place the hand number at `slotIndex` onto `gaugeIndex`, returning the next state.
 *
 * Pure: never mutates `state`. Illegal placements (overshoot, bad index,
 * game over) are rejected by returning the input state unchanged. On an exact
 * hit the gauge clears, scores its target, and is replaced by a fresh gauge
 * with a new random target.
 */
export function place(
  state: GameState,
  slotIndex: number,
  gaugeIndex: number,
): GameState {
  if (state.status !== "playing") return state;
  if (slotIndex < 0 || slotIndex >= state.hand.length) return state;
  if (gaugeIndex < 0 || gaugeIndex >= state.gauges.length) return state;

  const n = state.hand[slotIndex];
  if (!canPlaceOn(state, n, gaugeIndex)) return state;

  const targets = [...state.targets];
  const gauges = [...state.gauges];
  const filled = gauges[gaugeIndex] + n;
  let score = state.score;
  let rng = state.rng;
  let lastClearedIndex: number | null = null;

  if (filled === targets[gaugeIndex]) {
    // Exact hit: score the cleared target, then spawn a fresh gauge.
    score += targets[gaugeIndex];
    const [newTarget, next] = nextInt(rng, state.targetMin, state.targetMax);
    rng = next;
    targets[gaugeIndex] = newTarget;
    gauges[gaugeIndex] = 0;
    lastClearedIndex = gaugeIndex;
  } else {
    gauges[gaugeIndex] = filled;
  }

  return settle(
    refill({
      ...state,
      hand: removeAt(state.hand, slotIndex),
      targets,
      gauges,
      score,
      lastClearedIndex,
      turn: state.turn + 1,
      rng,
    }),
  );
}
