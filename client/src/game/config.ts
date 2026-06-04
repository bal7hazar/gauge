/**
 * v1 difficulty tuning knobs (CONTEXT.md §6).
 * Target difficulty: roughly a 50% chance of a "short/bad" run.
 * Hand + reserve hand agency back to the player; the main over-easy risk is
 * lockout becoming too rare. Tune via gauge count / targets / reserve size.
 */
export interface GaugeConfig {
  /** Number of gauges in play. */
  gaugeCount: number;
  /** Each gauge's target is a random integer in [targetMin, targetMax], fixed for the run. */
  targetMin: number;
  targetMax: number;
  /** Inclusive bounds of the uniform draw distribution for hand numbers. */
  drawMin: number;
  drawMax: number;
  /** Numbers held in hand; the hand refills to this size only once empty. */
  handSize: number;
  /** Maximum numbers the reserve can hold. */
  reserveSize: number;
}

/** v1: 3 gauges with targets in [10, 30], draws [1, 9], hand 3, reserve 3. */
export const DEFAULT_CONFIG: GaugeConfig = {
  gaugeCount: 3,
  targetMin: 10,
  targetMax: 30,
  drawMin: 1,
  drawMax: 9,
  handSize: 3,
  reserveSize: 3,
};
