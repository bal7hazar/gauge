/**
 * v1 difficulty tuning knobs (CONTEXT.md §6).
 * Target difficulty: roughly a 50% chance of a "short/bad" run.
 * These are the three levers to tune by playtest.
 */
export interface GaugeConfig {
  /** Fixed target each gauge must be filled to, exactly. */
  targets: number[];
  /** Inclusive lower bound of the uniform draw distribution. */
  drawMin: number;
  /** Inclusive upper bound of the uniform draw distribution. */
  drawMax: number;
}

/** v1: 3 gauges 30/50/70, draws uniform over [1, 15]. */
export const DEFAULT_CONFIG: GaugeConfig = {
  targets: [30, 50, 70],
  drawMin: 1,
  drawMax: 15,
};

/** Smaller/faster reference config used in design examples and tests. */
export const REFERENCE_CONFIG: GaugeConfig = {
  targets: [10, 15, 20],
  drawMin: 1,
  drawMax: 9,
};
