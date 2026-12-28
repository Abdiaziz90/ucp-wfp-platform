import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";

export type LocationPoint = { name: string; value: number; lat: number; lng: number };

export default function LocationMap({ points }: { points: LocationPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));

  return (
    <div className="h-[280px] w-full overflow-hidden rounded-xl border border-border">
      <MapContainer
        center={[5.2, 46.2]}
        zoom={5}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%", background: "var(--surface-2)" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.map((p) => (
          <CircleMarker
            key={p.name}
            center={[p.lat, p.lng]}
            radius={8 + (p.value / max) * 18}
            pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 0.45, weight: 2 }}
          >
            <Tooltip direction="top" offset={[0, -4]}>
              <span style={{ fontSize: 12 }}>
                <strong>{p.name}</strong>: {p.value.toLocaleString()} records
              </span>
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
