import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Entry } from "./domain";
export default function MapPanel({
  items,
  open,
}: {
  items: Entry[];
  open: (r: Entry) => void;
}) {
  const node = useRef<HTMLDivElement>(null),
    [failure, setFailure] = useState(false);
  useEffect(() => {
    if (!node.current) return;
    setFailure(false);
    const map = L.map(node.current, { scrollWheelZoom: false }).setView(
      [23.8, 121],
      7,
    );
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    ).addTo(map);
    tiles.on("tileerror", () => setFailure(true));
    const points: L.LatLngTuple[] = [];
    items.forEach((r) => {
      if (r.lat == null || r.lng == null) return;
      const p: L.LatLngTuple = [r.lat, r.lng];
      points.push(p);
      const label = document.createElement("span");
      label.textContent = r.name;
      L.marker(p, {
        title: r.name,
        alt: r.name,
        icon: L.divIcon({ className: "mapdot", html: "●", iconSize: [22, 22] }),
      })
        .bindTooltip(label)
        .on("click", () => open(r))
        .addTo(map);
    });
    if (points.length)
      map.fitBounds(L.latLngBounds(points), { padding: [35, 35], maxZoom: 14 });
    return () => {
      map.remove();
    };
  }, [items, open]);
  return (
    <section>
      <p className="muted" role="status">
        {failure
          ? "地圖底圖暫時無法載入，可繼續使用下方資源列表。"
          : `本頁有 ${items.filter((r) => r.lat !== null).length} 筆資料提供座標。點選圖釘查看詳情。`}
      </p>
      <div className="map" ref={node} aria-label="本頁資源地圖" />
    </section>
  );
}
