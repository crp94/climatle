type LatLng = [number, number];
const RAD = Math.PI / 180;
const ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

export function distanceKm([a, b]: LatLng, [c, d]: LatLng) {
  const s = Math.sin(((c - a) * RAD) / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin(((d - b) * RAD) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s))));
}

/** Compass sector (0 = north, clockwise) in which to set out along the shortest route. */
export function sector([a, b]: LatLng, [c, d]: LatLng) {
  const y = Math.sin((d - b) * RAD) * Math.cos(c * RAD);
  const x = Math.cos(a * RAD) * Math.sin(c * RAD) - Math.sin(a * RAD) * Math.cos(c * RAD) * Math.cos((d - b) * RAD);
  return Math.round(((Math.atan2(y, x) / RAD + 360) % 360) / 45) % 8;
}

export const arrow = (from: LatLng, to: LatLng) => ARROWS[sector(from, to)];
