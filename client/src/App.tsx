import { Gauge } from "@/components/Gauge";
import { DEFAULT_CONFIG } from "@/game/config";
import { useGame } from "@/hooks/useGame";

export function App() {
  const { state, play, restart } = useGame(DEFAULT_CONFIG);
  const isOver = state.status === "over";

  return (
    <main className="app">
      <header className="app__header">
        <h1 className="app__title">GAUGE</h1>
        <div className="app__score">
          <span className="app__score-label">SCORE</span>
          <span className="app__score-value">{state.score}</span>
        </div>
      </header>

      <section className="draw" aria-live="polite">
        <span className="draw__label">{isOver ? "LOCKED" : "DRAW"}</span>
        <span className={`draw__value ${isOver ? "draw__value--over" : ""}`}>
          {state.draw}
        </span>
      </section>

      <section className="board">
        {state.targets.map((_, i) => (
          <Gauge key={i} state={state} index={i} onPlace={play} />
        ))}
      </section>

      <footer className="app__footer">
        {isOver ? (
          <div className="gameover">
            <p className="gameover__text">
              {state.draw} fit nowhere — run ended after {state.turn} turns.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => restart()}
            >
              New run
            </button>
          </div>
        ) : (
          <p className="hint">
            Drop the draw into a gauge — fill it to <em>exactly</em> its target
            to clear it. Never overshoot.
          </p>
        )}
      </footer>
    </main>
  );
}
