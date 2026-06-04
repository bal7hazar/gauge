import { useCallback, useState } from "react";
import { DEFAULT_CONFIG, type GaugeConfig } from "@/game/config";
import { createGame, type GameState, place } from "@/game/engine";

/** Fresh seed for a live run; reproducible runs pass an explicit seed. */
function freshSeed(): number {
  return (Date.now() ^ (Math.random() * 0xffffffff)) | 0;
}

export interface UseGame {
  state: GameState;
  /** Place a hand number onto a gauge. No-op if the placement is illegal. */
  play: (slotIndex: number, gaugeIndex: number) => void;
  /** Start a new run, optionally with a fixed seed for reproducibility. */
  restart: (seed?: number) => void;
}

export function useGame(
  config: GaugeConfig = DEFAULT_CONFIG,
  seed?: number,
): UseGame {
  const [state, setState] = useState<GameState>(() =>
    createGame(config, seed ?? freshSeed()),
  );

  const play = useCallback((slotIndex: number, gaugeIndex: number) => {
    setState((prev) => place(prev, slotIndex, gaugeIndex));
  }, []);

  const restart = useCallback(
    (nextSeed?: number) => {
      setState(createGame(config, nextSeed ?? freshSeed()));
    },
    [config],
  );

  return { state, play, restart };
}
