import type { GameState } from "@/game/engine";
import { canPlaceOn, slack } from "@/game/engine";

interface GaugeProps {
  state: GameState;
  index: number;
  /** The currently selected held number, or null if none is selected. */
  selected: number | null;
  onPlace: (index: number) => void;
}

/**
 * A single gauge rendered as a vertical filling meter.
 * Shows current/target and the remaining slack. When a number is selected and
 * would fit, the gauge previews where the fill would land; an exact-hit preview
 * is highlighted to make the satisfying "clear" legible before committing.
 */
export function Gauge({ state, index, selected, onPlace }: GaugeProps) {
  const current = state.gauges[index];
  const target = state.targets[index];
  const room = slack(state, index);
  const playable =
    state.status === "playing" &&
    selected !== null &&
    canPlaceOn(state, selected, index);

  const fillPct = (current / target) * 100;
  const previewPct =
    playable && selected !== null
      ? ((current + selected) / target) * 100
      : fillPct;
  const wouldClear =
    playable && selected !== null && current + selected === target;

  return (
    <button
      type="button"
      className={`gauge ${playable ? "gauge--playable" : ""} ${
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
