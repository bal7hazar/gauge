import { useCallback, useState } from "react";
import { DEFAULT_CONFIG, type GaugeConfig } from "@/game/config";
import { createGame, type GameState, place } from "@/game/engine";

/** Fresh seed for a live run; reproducible runs pass an explicit seed. */
function freshSeed(): number {
  return (Date.now() ^ (Math.random() * 0xffffffff)) | 0;
}

export interface UseGame {
  state: GameState;
  /** Place the current draw on a gauge. No-op if illegal or game over. */
  play: (index: number) => void;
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

  const play = useCallback((index: number) => {
    setState((prev) => place(prev, index));
  }, []);

  const restart = useCallback(
    (nextSeed?: number) => {
      setState(createGame(config, nextSeed ?? freshSeed()));
    },
    [config],
  );

  return { state, play, restart };
}
