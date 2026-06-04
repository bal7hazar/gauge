import type { GaugeConfig } from "./config";
import { nextInt, type RngState, seedRng } from "./rng";

export type GameStatus = "playing" | "over";

/** Where a placed/stashed number comes from. */
export type Source = "hand" | "reserve";

export interface GameState {
  /** Inclusive draw bounds, carried so the reducer stays self-contained. */
  drawMin: number;
  drawMax: number;
  /** Hand size to refill to, and the reserve capacity. */
  handSize: number;
  reserveSize: number;
  /** Fixed target of each gauge, randomized at run start. */
  targets: number[];
  /** Current sum of each gauge; starts at 0, resets to 0 on a clear. */
  gauges: number[];
  /** Numbers in hand; refills to handSize only once fully empty. */
  hand: number[];
  /** Deferred numbers; up to reserveSize. */
  reserve: number[];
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

/** Whether any held number (hand or reserve) fits any gauge. */
export function anyNumberFits(state: GameState): boolean {
  return [...state.hand, ...state.reserve].some(
    (n) => legalGaugesFor(state, n).length > 0,
  );
}

/** Whether a stash is possible: a hand number to move and reserve room. */
export function canStash(state: GameState): boolean {
  return state.hand.length > 0 && state.reserve.length < state.reserveSize;
}

/** Whether the player has any legal action left. */
export function hasLegalMove(state: GameState): boolean {
  return anyNumberFits(state) || canStash(state);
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

/** Mark the run over if no legal action remains. */
function settle(state: GameState): GameState {
  return hasLegalMove(state) ? state : { ...state, status: "over" };
}

/** Start a fresh run: random targets, all gauges at 0, full hand, empty reserve. */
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
    handSize: config.handSize,
    reserveSize: config.reserveSize,
    targets,
    gauges: targets.map(() => 0),
    hand,
    reserve: [],
    score: 0,
    turn: 0,
    lastClearedIndex: null,
    status: "playing",
    rng,
  });
}

/**
 * Action (A): place the number at `slotIndex` of `source` onto `gaugeIndex`.
 *
 * Pure: never mutates `state`. Illegal placements (overshoot, bad index,
 * game over) are rejected by returning the input state unchanged.
 */
export function place(
  state: GameState,
  source: Source,
  slotIndex: number,
  gaugeIndex: number,
): GameState {
  if (state.status !== "playing") return state;

  const pool = source === "hand" ? state.hand : state.reserve;
  if (slotIndex < 0 || slotIndex >= pool.length) return state;
  if (gaugeIndex < 0 || gaugeIndex >= state.gauges.length) return state;

  const n = pool[slotIndex];
  if (!canPlaceOn(state, n, gaugeIndex)) return state;

  const hand = source === "hand" ? removeAt(state.hand, slotIndex) : state.hand;
  const reserve =
    source === "reserve" ? removeAt(state.reserve, slotIndex) : state.reserve;

  const gauges = [...state.gauges];
  const filled = gauges[gaugeIndex] + n;
  let score = state.score;
  let lastClearedIndex: number | null = null;
  if (filled === state.targets[gaugeIndex]) {
    // Exact hit: clear the gauge, score its target, reset to 0.
    score += state.targets[gaugeIndex];
    gauges[gaugeIndex] = 0;
    lastClearedIndex = gaugeIndex;
  } else {
    gauges[gaugeIndex] = filled;
  }

  return settle(
    refill({
      ...state,
      hand,
      reserve,
      gauges,
      score,
      lastClearedIndex,
      turn: state.turn + 1,
    }),
  );
}

/**
 * Action (B): stash the hand number at `handIndex` into the reserve.
 *
 * Pure. Rejected (returns input state) if the reserve is full, the index is
 * invalid, or the game is over.
 */
export function stash(state: GameState, handIndex: number): GameState {
  if (state.status !== "playing") return state;
  if (state.reserve.length >= state.reserveSize) return state;
  if (handIndex < 0 || handIndex >= state.hand.length) return state;

  const n = state.hand[handIndex];
  return settle(
    refill({
      ...state,
      hand: removeAt(state.hand, handIndex),
      reserve: [...state.reserve, n],
      lastClearedIndex: null,
      turn: state.turn + 1,
    }),
  );
}
