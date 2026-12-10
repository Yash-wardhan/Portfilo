/**
 * Time of day along the ride: sunrise at the first stop, night at the last.
 * Pure numbers so both the page (clock in the header) and the scene can use it.
 */

const START = 6 + 10 / 60; // 06:10
const END = 21; // 21:00
export const LAST_STOP = 9;

/** Clock time in hours for a trip position (0 … LAST_STOP). */
export const hoursAt = (trip: number) => START + (Math.min(Math.max(trip, 0), LAST_STOP) / LAST_STOP) * (END - START);

export function clockLabel(trip: number) {
  const h = hoursAt(trip);
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const h12 = ((hh + 11) % 12) + 1;
  return `${String(h12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
}

export function phaseLabel(trip: number) {
  const h = hoursAt(trip);
  if (h < 7) return "Sunrise";
  if (h < 11.5) return "Morning";
  if (h < 14.5) return "Noon";
  if (h < 17.6) return "Afternoon";
  if (h < 19) return "Sunset";
  if (h < 20) return "Dusk";
  return "Night";
}

/** 0 by day, 1 at night: lamps and windows come on through dusk. */
export function nightAt(trip: number) {
  const h = hoursAt(trip);
  return Math.min(1, Math.max(0, (h - 18.6) / 1.6));
}
