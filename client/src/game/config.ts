/**
 * v1 difficulty tuning knobs (CONTEXT.md §6).
 * Target difficulty: roughly a 50% chance of a "short/bad" run.
 * The hand of 3 is the only agency lever (the reserve was removed for being
 * too easy); each clear spawns a fresh, differently-sized gauge.
 */
export interface GaugeConfig {
  /** Number of gauges in play. */
  gaugeCount: number;
  /** Each gauge's target is a random integer in [targetMin, targetMax]; redrawn on each clear. */
  targetMin: number;
  targetMax: number;
  /** Inclusive bounds of the uniform draw distribution for hand numbers. */
  drawMin: number;
  drawMax: number;
  /** Numbers held in hand; the hand refills to this size only once empty. */
  handSize: number;
}

/** v1: 3 gauges with targets in [10, 30], draws [1, 9], hand 3. */
export const DEFAULT_CONFIG: GaugeConfig = {
  gaugeCount: 3,
  targetMin: 10,
  targetMax: 30,
  drawMin: 1,
  drawMax: 9,
  handSize: 3,
};
