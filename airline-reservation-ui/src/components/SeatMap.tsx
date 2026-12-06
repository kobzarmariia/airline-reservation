import { useMemo } from 'react';
import type { FlightSeatMap, Seat } from '../api';

interface Props {
  seatMap: FlightSeatMap;
  selected: Set<string>;
  /** Seats in the user's own active hold; drawn distinctly from others' holds. */
  ownHeld: Set<string>;
  disabled: boolean;
  onToggle: (seatNumber: string) => void;
}

const SEAT_PATTERN = /^(\d+)([A-Z])$/;

interface Layout {
  rows: number[];
  columns: string[];
  /** Index in `columns` after which to draw the aisle. */
  aisleAfter: number;
  byKey: Map<string, Seat>;
}

function buildLayout(seats: Seat[]): Layout {
  const rows = new Set<number>();
  const columns = new Set<string>();
  const byKey = new Map<string, Seat>();
  for (const seat of seats) {
    const m = SEAT_PATTERN.exec(seat.seatNumber);
    if (!m) continue;
    rows.add(Number(m[1]));
    columns.add(m[2]);
    byKey.set(seat.seatNumber, seat);
  }
  const sortedColumns = [...columns].sort();
  return {
    rows: [...rows].sort((a, b) => a - b),
    columns: sortedColumns,
    aisleAfter: Math.ceil(sortedColumns.length / 2) - 1,
    byKey,
  };
}

export function SeatMap({ seatMap, selected, ownHeld, disabled, onToggle }: Props) {
  const layout = useMemo(() => buildLayout(seatMap.seats), [seatMap.seats]);

  // Show a cabin label whenever the cabin class changes from one row to the next.
  const cabinByRow = useMemo(() => {
    const map = new Map<number, string>();
    for (const row of layout.rows) {
      const seat = layout.columns
        .map((c) => layout.byKey.get(`${row}${c}`))
        .find(Boolean);
      if (seat) map.set(row, seat.cabinClass);
    }
    return map;
  }, [layout]);

  return (
    <div className="seat-map">
      <div className="legend">
        <span><i className="seat available" /> Available</span>
        <span><i className="seat selected" /> Selected</span>
        <span><i className="seat own-held" /> Your hold</span>
        <span><i className="seat held" /> Held</span>
        <span><i className="seat occupied" /> Occupied</span>
      </div>

      <div className="cabin">
        <div className="seat-row header">
          <span className="row-label" />
          {layout.columns.map((c, i) => (
            <span key={c} className={`col-label${i === layout.aisleAfter ? ' aisle' : ''}`}>
              {c}
            </span>
          ))}
        </div>

        {layout.rows.map((row, idx) => {
          const cabin = cabinByRow.get(row);
          const prevCabin = idx > 0 ? cabinByRow.get(layout.rows[idx - 1]) : undefined;
          return (
            <div key={row}>
              {cabin && cabin !== prevCabin && <div className="cabin-label">{cabin}</div>}
              <div className="seat-row">
                <span className="row-label">{row}</span>
                {layout.columns.map((c, i) => {
                  const seat = layout.byKey.get(`${row}${c}`);
                  const aisle = i === layout.aisleAfter ? ' aisle' : '';
                  if (!seat) return <span key={c} className={`seat empty${aisle}`} />;

                  const isSelected = selected.has(seat.seatNumber);
                  const isOwn = ownHeld.has(seat.seatNumber);
                  const state = isOwn
                    ? 'own-held'
                    : isSelected
                      ? 'selected'
                      : seat.status.toLowerCase();
                  const clickable = !disabled && seat.status === 'AVAILABLE';

                  return (
                    <button
                      key={c}
                      type="button"
                      className={`seat ${state}${aisle}`}
                      disabled={!clickable}
                      onClick={() => onToggle(seat.seatNumber)}
                      title={`${seat.seatNumber} · ${seat.cabinClass} · ${seat.price} · ${seat.status}`}
                      aria-pressed={isSelected}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
