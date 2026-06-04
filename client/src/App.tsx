import { useState } from "react";
import { Gauge } from "@/components/Gauge";
import { EmptySlot, NumberTile } from "@/components/NumberTile";
import { DEFAULT_CONFIG } from "@/game/config";
import { canStash, legalGaugesFor, type Source } from "@/game/engine";
import { useGame } from "@/hooks/useGame";

interface Selection {
  source: Source;
  index: number;
  value: number;
}

export function App() {
  const { state, play, defer, restart } = useGame(DEFAULT_CONFIG);
  const [selected, setSelected] = useState<Selection | null>(null);
  const isOver = state.status === "over";

  // A selection can go stale after an action (the number left play); clamp it.
  const live =
    selected &&
    (selected.source === "hand" ? state.hand : state.reserve)[
      selected.index
    ] === selected.value
      ? selected
      : null;

  function pick(source: Source, index: number, value: number) {
    setSelected((prev) =>
      prev && prev.source === source && prev.index === index
        ? null
        : { source, index, value },
    );
  }

  function placeOn(gaugeIndex: number) {
    if (!live) return;
    play(live.source, live.index, gaugeIndex);
    setSelected(null);
  }

  function stashSelected() {
    if (!live || live.source !== "hand") return;
    defer(live.index);
    setSelected(null);
  }

  const reserveSlots = state.reserveSize;
  const canStashSelected =
    live?.source === "hand" && canStash(state) && !isOver;

  return (
    <main className="app">
      <header className="app__header">
        <h1 className="app__title">GAUGE</h1>
        <div className="app__score">
          <span className="app__score-label">SCORE</span>
          <span className="app__score-value">{state.score}</span>
        </div>
      </header>

      <section className="board">
        {state.targets.map((_, i) => (
          <Gauge
            key={i}
            state={state}
            index={i}
            selected={live?.value ?? null}
            onPlace={placeOn}
          />
        ))}
      </section>

      {!isOver && (
        <p className="prompt" aria-live="polite">
          {live
            ? `Place ${live.value} on a gauge${
                canStashSelected ? " — or stash it" : ""
              }`
            : "Pick a number from your hand or reserve"}
        </p>
      )}

      <section className="pools">
        <div className="pool">
          <span className="pool__label">HAND</span>
          <div className="pool__tiles">
            {state.hand.map((n, i) => (
              <NumberTile
                key={`h-${i}`}
                value={n}
                selected={live?.source === "hand" && live.index === i}
                dead={!isOver && legalGaugesFor(state, n).length === 0}
                onClick={() => pick("hand", i, n)}
              />
            ))}
          </div>
        </div>

        <div className="pool">
          <span className="pool__label">RESERVE</span>
          <div className="pool__tiles">
            {Array.from({ length: reserveSlots }, (_, i) => {
              const n = state.reserve[i];
              if (n === undefined) return <EmptySlot key={`r-${i}`} />;
              return (
                <NumberTile
                  key={`r-${i}`}
                  value={n}
                  selected={live?.source === "reserve" && live.index === i}
                  dead={!isOver && legalGaugesFor(state, n).length === 0}
                  onClick={() => pick("reserve", i, n)}
                />
              );
            })}
          </div>
        </div>
      </section>

      <footer className="app__footer">
        {isOver ? (
          <div className="gameover">
            <p className="gameover__text">
              No legal move left — run ended after {state.turn} turns.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                restart();
                setSelected(null);
              }}
            >
              New run
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn"
            onClick={stashSelected}
            disabled={!canStashSelected}
          >
            Stash → reserve
          </button>
        )}
      </footer>
    </main>
  );
}
