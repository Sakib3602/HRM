import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { clockTime } from './attendance';

export interface Route {
  pieces: { lat: number; lng: number; at: string }[][];
  stops: { lat: number; lng: number; from: string; to: string }[];
  gaps: { from: string; to: string }[];
  distance: number;
}

// Start and end pins sit above their point, so a stop at the same place stays visible
const marker = (text: string, tone: string) =>
  L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: tone === 'map-pin-end' ? [14, 42] : [14, 14], html: `<span class="map-pin ${tone}">${text}</span>` });

const RouteMap = ({ route, open }: { route: Route; open: boolean }) => {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const points = route.pieces.flat();
    if (!box.current || !points.length) return;
    const map = L.map(box.current, { scrollWheelZoom: false });
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    // One line per piece: where the phone sent nothing, nothing is drawn
    for (const piece of route.pieces) {
      L.polyline(piece.map((p): [number, number] => [p.lat, p.lng]), { className: 'map-route', weight: 4, lineCap: 'butt', lineJoin: 'miter' }).addTo(map);
      for (const p of piece) {
        L.circleMarker([p.lat, p.lng], { radius: 7, stroke: false, fillOpacity: 0 }).bindTooltip(clockTime(p.at)).addTo(map);
      }
    }
    route.stops.forEach((s, i) =>
      L.marker([s.lat, s.lng], { icon: marker(String(i + 1), 'map-pin-stop') })
        .bindTooltip(`Stopped ${clockTime(s.from)} to ${clockTime(s.to)}`)
        .addTo(map)
    );
    const first = points[0];
    const last = points[points.length - 1];
    L.marker([last.lat, last.lng], { icon: marker(open ? 'Now' : 'Out', 'map-pin-end'), zIndexOffset: 1000 })
      .bindTooltip(`${open ? 'Last seen' : 'Clocked out'} ${clockTime(last.at)}`)
      .addTo(map);
    L.marker([first.lat, first.lng], { icon: marker('In', 'map-pin-end'), zIndexOffset: 900 })
      .bindTooltip(`Clocked in ${clockTime(first.at)}`)
      .addTo(map);

    map.fitBounds(L.latLngBounds(points.map((p): [number, number] => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 16 });
    return () => {
      map.remove();
    };
  }, [route, open]);

  return <div ref={box} className="isolate h-[440px] w-full bg-raised" />;
};

export default RouteMap;
