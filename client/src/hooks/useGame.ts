import { useCallback, useState } from "react";
import { DEFAULT_CONFIG, type GaugeConfig } from "@/game/config";
import {
  createGame,
  type GameState,
  place,
  type Source,
  stash,
} from "@/game/engine";

/** Fresh seed for a live run; reproducible runs pass an explicit seed. */
function freshSeed(): number {
  return (Date.now() ^ (Math.random() * 0xffffffff)) | 0;
}

export interface UseGame {
  state: GameState;
  /** Place a held number (hand or reserve) onto a gauge. No-op if illegal. */
  play: (source: Source, slotIndex: number, gaugeIndex: number) => void;
  /** Defer a hand number into the reserve. No-op if the reserve is full. */
  defer: (handIndex: number) => void;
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

  const play = useCallback(
    (source: Source, slotIndex: number, gaugeIndex: number) => {
      setState((prev) => place(prev, source, slotIndex, gaugeIndex));
    },
    [],
  );

  const defer = useCallback((handIndex: number) => {
    setState((prev) => stash(prev, handIndex));
  }, []);

  const restart = useCallback(
    (nextSeed?: number) => {
      setState(createGame(config, nextSeed ?? freshSeed()));
    },
    [config],
  );

  return { state, play, defer, restart };
}
