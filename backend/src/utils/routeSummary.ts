export interface Point {
  at: Date;
  lat: number;
  lng: number;
  accuracy: number;
}

const GAP_MINUTES = 5;
const STOP_MINUTES = 5;
const STOP_METERS = 75;
const MAX_ACCURACY = 150;

const minutes = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;

export const meters = (a: Pick<Point, "lat" | "lng">, b: Pick<Point, "lat" | "lng">) => {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
};

/**
 * Turns raw points (oldest first) into route pieces, stops and gaps.
 * A gap means the phone sent nothing, so the route is cut there instead of guessing a line.
 */
export const summarizeRoute = (raw: Point[], start: Date, end: Date) => {
  const points = raw.filter((p) => p.accuracy <= MAX_ACCURACY);
  const pieces: Point[][] = [];
  const gaps: { from: Date; to: Date }[] = [];
  const addGap = (from: Date, to: Date) => minutes(from, to) > GAP_MINUTES && gaps.push({ from, to });

  let last = start;
  for (const p of points) {
    if (addGap(last, p.at) || pieces.length === 0) pieces.push([]);
    pieces[pieces.length - 1].push(p);
    last = p.at;
  }
  addGap(last, end);

  const stops: { lat: number; lng: number; from: Date; to: Date }[] = [];
  let distance = 0;
  for (const piece of pieces) {
    let anchor = 0;
    let from = piece[0]; // distance only counts real moves, so GPS drift while standing still adds nothing
    for (let i = 1; i <= piece.length; i++) {
      const p = piece[i];
      if (p && meters(from, p) >= 25) {
        distance += meters(from, p);
        from = p;
      }
      if (p && meters(piece[anchor], p) <= STOP_METERS) continue;
      const lastInside = piece[i - 1];
      if (minutes(piece[anchor].at, lastInside.at) >= STOP_MINUTES) {
        stops.push({ lat: piece[anchor].lat, lng: piece[anchor].lng, from: piece[anchor].at, to: lastInside.at });
      }
      anchor = i;
    }
  }
  return { pieces, stops, gaps, distance: Math.round(distance) };
};
