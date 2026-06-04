interface NumberTileProps {
  value: number;
  selected: boolean;
  /** Dimmed when the number cannot be placed anywhere (no fitting gauge). */
  dead?: boolean;
  onClick: () => void;
}

/** A single held number in the hand that can be selected for placement. */
export function NumberTile({
  value,
  selected,
  dead,
  onClick,
}: NumberTileProps) {
  return (
    <button
      type="button"
      className={`tile ${selected ? "tile--selected" : ""} ${
        dead ? "tile--dead" : ""
      }`}
      onClick={onClick}
    >
      {value}
    </button>
  );
}
