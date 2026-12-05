import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  sub?: string;
  kind?: "available" | "urgent" | "reserved" | "picked" | "selected";
}

const KIND_COLORS: Record<string, string> = {
  available: "#10B981",
  urgent: "#F59E0B",
  reserved: "#38BDF8",
  picked: "#A78BFA",
  selected: "#F87171",
};

function pinIcon(kind: MapMarker["kind"]) {
  const color = KIND_COLORS[kind ?? "available"];
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:16px;height:16px;border-radius:9999px;background:${color};border:2px solid #0B1118;box-shadow:0 0 0 5px ${color}2e, 0 0 14px ${color}"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -10],
  });
}

function ClickCatcher({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick?.(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ center }: { center?: [number, number] }) {
  const map = useMap();
  const lat = center?.[0];
  const lng = center?.[1];
  useEffect(() => {
    if (lat != null && lng != null) map.setView([lat, lng], Math.max(map.getZoom(), 12));
  }, [lat, lng, map]);
  return null;
}

interface MapViewProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  clickToSet?: boolean;
  onPick?: (lat: number, lng: number) => void;
  height?: number;
  className?: string;
}

/** Dark Leaflet map with glowing pins; optional click-to-set coordinate picking. */
export default function MapView({
  markers,
  center,
  zoom = 12,
  clickToSet = false,
  onPick,
  height = 380,
  className,
}: MapViewProps) {
  const initial: [number, number] =
    center ?? (markers.length ? [markers[0].lat, markers[0].lng] : [19.076, 72.8777]);
  return (
    <div className={className} style={{ height }} data-testid="map-view">
      <MapContainer
        center={initial}
        zoom={zoom}
        scrollWheelZoom
        style={{ height: "100%", borderRadius: "0.75rem", zIndex: 0 }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="dark-tiles"
        />
        {markers.map((m, i) => (
          <Marker key={`${m.lat}-${m.lng}-${i}`} position={[m.lat, m.lng]} icon={pinIcon(m.kind)}>
            <Popup>
              <strong>{m.label}</strong>
              {m.sub ? (
                <>
                  <br />
                  <span>{m.sub}</span>
                </>
              ) : null}
            </Popup>
          </Marker>
        ))}
        {clickToSet && <ClickCatcher onPick={onPick} />}
        <Recenter center={center} />
      </MapContainer>
    </div>
  );
}
