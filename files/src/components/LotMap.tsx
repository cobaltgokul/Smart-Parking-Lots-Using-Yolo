import type { Slot } from "@/lib/parking";
import { useMedia } from "@/lib/hooks";

const PAINT = ["#e9ebea", "#b9bec2", "#7c2f2b", "#5c6670", "#d4cdbd", "#2f4a45"];

export function Car({ color }: { color: string }) {
  return (
    <svg className="car" viewBox="0 0 44 84" aria-hidden="true">
      <path d="M1 27h4v7H2zM43 27h-4v7h3z" fill={color} />
      <path d="M9 4Q22-1 35 4q4 2 4 10v58q0 7-4 8-13 3-26 0-4-1-4-8V14Q5 6 9 4z" fill={color} />
      <path d="M8 28q14-7 28 0l-3 10q-11-3-22 0z" fill="#111417" opacity=".82" />
      <path d="M11 64q11 3 22 0l3 8q-14 4-28 0z" fill="#111417" opacity=".72" />
      <path d="M7 32l3 8v21l-3 6zM37 32l-3 8v21l3 6z" fill="#111417" opacity=".55" />
      <path d="M8 7l7-2-1 4-6 3zM36 7l-7-2 1 4 6 3z" fill="#fff6d0" />
    </svg>
  );
}

interface Props {
  slots: Slot[];
  selected?: string | null;
  mine?: Set<string>;
  onPick?: (slot: Slot) => void;
  /** Bays per row on wide and narrow screens. */
  columns?: [wide: number, narrow: number];
}

/** A parking level seen from above. Rows face each other across a driving lane. */
export function LotMap({ slots, selected, mine, onPick, columns = [8, 4] }: Props) {
  const narrow = useMedia("(max-width: 700px)");
  const perRow = columns[narrow ? 1 : 0];
  const rows: Slot[][] = [];
  for (let i = 0; i < slots.length; i += perRow) rows.push(slots.slice(i, i + perRow));

  return (
    <div className="lot" style={{ "--cols": perRow } as React.CSSProperties}>
      {rows.map((row, r) => (
        <div key={r} className="lot-block">
          <div className={`lot-row ${r % 2 ? "faces-up" : "faces-down"}`}>
            {row.map((slot) => (
              <Bay
                key={slot.id}
                slot={slot}
                selected={slot.id === selected}
                mine={mine?.has(slot.id) ?? false}
                onPick={onPick}
              />
            ))}
          </div>
          {r % 2 === 0 && <div className="lane" aria-hidden="true"><i /><i /></div>}
        </div>
      ))}
    </div>
  );
}

function Bay({ slot, selected, mine, onPick }: { slot: Slot; selected: boolean; mine: boolean; onPick?: Props["onPick"] }) {
  const free = slot.status === "empty";
  const state = mine ? "your booking" : free ? "free" : slot.status === "booked" ? "booked" : "occupied";
  return (
    <button
      type="button"
      className={`bay ${free ? "is-free" : ""} ${selected ? "is-selected" : ""} ${mine ? "is-mine" : ""}`}
      disabled={!free}
      aria-pressed={free ? selected : undefined}
      aria-label={`Bay ${slot.number}, ${state}`}
      onClick={() => onPick?.(slot)}
    >
      <span className="bay-number">{slot.number}</span>
      {(selected || !free) && <Car color={selected || mine ? "#1f5bd8" : PAINT[(slot.number * 5) % PAINT.length]} />}
    </button>
  );
}

export function LotKey({ mine = false }: { mine?: boolean }) {
  return (
    <ul className="lot-key">
      <li><i className="key-free" />Free</li>
      <li><i className="key-taken" />Taken</li>
      {mine && <li><i className="key-mine" />Yours</li>}
    </ul>
  );
}
