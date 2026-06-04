import type { GameState } from "@/game/engine";
import { canPlace, slack } from "@/game/engine";

interface GaugeProps {
  state: GameState;
  index: number;
  onPlace: (index: number) => void;
}

/**
 * A single gauge rendered as a vertical filling meter.
 * Shows current/target, the remaining slack, and — when the current draw
 * would fit — a preview of where the fill would land. An exact-hit preview
 * is highlighted to make the satisfying "clear" legible before committing.
 */
export function Gauge({ state, index, onPlace }: GaugeProps) {
  const current = state.gauges[index];
  const target = state.targets[index];
  const room = slack(state, index);
  const playable = state.status === "playing" && canPlace(state, index);

  const fillPct = (current / target) * 100;
  const previewPct = playable
    ? ((current + state.draw) / target) * 100
    : fillPct;
  const wouldClear = playable && current + state.draw === target;

  return (
    <button
      type="button"
      className={`gauge ${playable ? "gauge--playable" : "gauge--locked"} ${
        wouldClear ? "gauge--clear" : ""
      }`}
      onClick={() => playable && onPlace(index)}
      disabled={!playable}
    >
      <div className="gauge__meter">
        {playable && previewPct > fillPct && (
          <div
            className="gauge__preview"
            style={{ height: `${previewPct}%` }}
          />
        )}
        <div className="gauge__fill" style={{ height: `${fillPct}%` }} />
      </div>
      <div className="gauge__readout">
        <span className="gauge__value">{current}</span>
        <span className="gauge__sep">/</span>
        <span className="gauge__target">{target}</span>
      </div>
      <div className="gauge__slack">slack {room}</div>
    </button>
  );
}
