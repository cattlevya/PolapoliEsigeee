"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Compass, Layers, LocateFixed, Wind } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import { CRATER_LAT, CRATER_LON, getStatusColor } from "@/lib/format";
import type { PoskoGeoJsonFeature, PoskoProperties, ZonaFeatureCollection } from "@/lib/types";

const SELAT_SUNDA_CENTER: [number, number] = [-6.08, 105.62];

function getRecentSatelliteDate(): string {
  const dt = new Date(Date.now() - 48 * 3600 * 1000);
  return dt.toISOString().slice(0, 10);
}

function makePoskoIcon(posko: PoskoProperties, isSelected: boolean): L.DivIcon {
  const { fill, text, ring } = getStatusColor(posko.status_tampil);
  const size = isSelected ? 34 : 26;
  const stroke = isSelected ? "#111111" : ring;
  const strokeWidth = isSelected ? 3 : 2;
  const symbol =
    posko.status_tampil === "Aman"
      ? "✓"
      : posko.status_tampil === "Waspada"
        ? "!"
        : posko.status_tampil === "Berisiko"
          ? "⚠"
          : "×";

  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${fill};color:${text};border:${strokeWidth}px solid ${stroke};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${isSelected ? 15 : 12}px;box-shadow:0 3px 10px rgba(0,0,0,0.22);">${symbol}</div>`,
  });
}

function makeCraterIcon(): L.DivIcon {
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:999px;background:#111111;color:#E5484D;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;box-shadow:0 4px 12px rgba(0,0,0,0.35);">▲</div>`,
  });
}

function makeUserIcon(): L.DivIcon {
  return L.divIcon({
    className: "",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:18px;height:18px;border-radius:999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(37,99,235,0.5);"></div>`,
  });
}

function MapFlyHandler({
  selectedPosko,
  fitTrigger,
}: {
  selectedPosko: PoskoProperties | null;
  fitTrigger: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (selectedPosko) {
      map.flyTo([selectedPosko.latitude, selectedPosko.longitude], Math.max(map.getZoom(), 11), {
        duration: 0.6,
      });
    }
  }, [map, selectedPosko]);

  useEffect(() => {
    if (fitTrigger > 0) {
      map.flyTo(SELAT_SUNDA_CENTER, 10, { duration: 0.6 });
    }
  }, [map, fitTrigger]);

  return null;
}

export interface KrakatauMapProps {
  poskoFeatures: PoskoGeoJsonFeature[];
  zonaGeoJson?: ZonaFeatureCollection | null;
  selectedId: number | null;
  onSelectPosko: (posko: PoskoProperties) => void;
  radiusAmanKm: number;
  windSpeedKnots?: number | null;
  onUserLocation?: (coords: { lat: number; lon: number }) => void;
  userCoords?: { lat: number; lon: number } | null;
}

export type BasemapId = "street" | "rbi" | "satelit" | "osm" | "terang";

const BASEMAP_OPTIONS: { id: BasemapId; label: string; shortLabel: string }[] = [
  { id: "street", label: "Jalan Rinci", shortLabel: "Jalan" },
  { id: "rbi", label: "RBI BIG (ID)", shortLabel: "RBI BIG" },
  { id: "satelit", label: "Satelit Hybrid", shortLabel: "Satelit" },
  { id: "osm", label: "OSM Detail", shortLabel: "OSM" },
  { id: "terang", label: "Monokrom", shortLabel: "Monokrom" },
];

export default function KrakatauMapClient({
  poskoFeatures,
  zonaGeoJson,
  selectedId,
  onSelectPosko,
  radiusAmanKm,
  windSpeedKnots,
  onUserLocation,
  userCoords,
}: KrakatauMapProps) {
  const [basemap, setBasemap] = useState<BasemapId>("street");
  const [showPosko, setShowPosko] = useState(true);
  const [showZona, setShowZona] = useState(true);
  const [showHimawari, setShowHimawari] = useState(false);
  const [showTopografi, setShowTopografi] = useState(false);
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [geoLoading, setGeoLoading] = useState(false);

  const selectedPosko = useMemo(() => {
    const found = poskoFeatures.find((f) => f.properties.id === selectedId);
    return found ? found.properties : null;
  }, [poskoFeatures, selectedId]);

  const satDate = useMemo(() => getRecentSatelliteDate(), []);
  const craterIcon = useMemo(() => makeCraterIcon(), []);
  const userIcon = useMemo(() => makeUserIcon(), []);

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        onUserLocation?.({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setGeoLoading(false);
      },
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  return (
    <div className="relative h-full w-full min-h-[240px] overflow-hidden rounded-[16px] border border-[var(--line)] bg-[#EAEAE6]">
      <MapContainer
        center={SELAT_SUNDA_CENTER}
        zoom={10}
        scrollWheelZoom
        className="h-full w-full"
        zoomControl={false}
      >
        <MapFlyHandler selectedPosko={selectedPosko} fitTrigger={fitTrigger} />

        {basemap === "street" && (
          <TileLayer
            attribution="&copy; Esri, HERE, Garmin, OpenStreetMap"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={18}
          />
        )}

        {basemap === "rbi" && (
          <TileLayer
            attribution="&copy; Badan Informasi Geospasial (BIG): Rupabumi Indonesia"
            url="https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={18}
          />
        )}

        {basemap === "satelit" && (
          <>
            <TileLayer
              attribution="&copy; Esri, Maxar, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={18}
            />
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={16}
            />
          </>
        )}

        {basemap === "osm" && (
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
          />
        )}

        {basemap === "terang" && (
          <>
            <TileLayer
              attribution="&copy; Esri, HERE, Garmin, OpenStreetMap"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={16}
            />
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={16}
            />
          </>
        )}

        {showTopografi && (
          <TileLayer
            attribution="&copy; OpenTopoMap (SRTM/Topografi)"
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
            opacity={0.45}
            maxNativeZoom={17}
          />
        )}

        {showHimawari && (
          <TileLayer
            attribution="Citra Satelit NASA GIBS"
            url={`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${satDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`}
            opacity={0.5}
            maxNativeZoom={9}
          />
        )}

        {showZona && zonaGeoJson && (
          <GeoJSON
            key="zona-krb"
            data={zonaGeoJson as unknown as GeoJSON.GeoJsonObject}
            filter={(feat) => feat.geometry?.type !== "Point"}
            style={(feat) => {
              const kode = String(feat?.properties?.kode ?? "");
              if (kode === "krb_3") {
                return { color: "#E5484D", weight: 2, fillColor: "#E5484D", fillOpacity: 0.24 };
              }
              if (kode === "krb_2") {
                return { color: "#FF7E00", weight: 1.5, fillColor: "#FF7E00", fillOpacity: 0.16 };
              }
              if (kode === "krb_1") {
                return { color: "#F2A93B", weight: 1.5, fillColor: "#F2A93B", fillOpacity: 0.12 };
              }
              return {
                color: "#111111",
                weight: 1.5,
                dashArray: "6 6",
                fillOpacity: 0,
              };
            }}
          />
        )}

        <Circle
          center={[CRATER_LAT, CRATER_LON]}
          radius={radiusAmanKm * 1000}
          pathOptions={{
            color: "#111111",
            weight: 1.5,
            dashArray: "4 4",
            fillOpacity: 0,
          }}
        />

        <Marker position={[CRATER_LAT, CRATER_LON]} icon={craterIcon}>
          <Tooltip direction="top" offset={[0, -10]}>
            <strong>Gunung Anak Krakatau</strong> ({CRATER_LAT}, {CRATER_LON})
          </Tooltip>
        </Marker>

        {userCoords && (
          <Marker position={[userCoords.lat, userCoords.lon]} icon={userIcon}>
            <Tooltip direction="top">Lokasi Anda</Tooltip>
          </Marker>
        )}

        {selectedPosko && (
          <Polyline
            positions={[
              [CRATER_LAT, CRATER_LON],
              [selectedPosko.latitude, selectedPosko.longitude],
            ]}
            pathOptions={{ color: "#111111", weight: 2, dashArray: "6 5" }}
          >
            <Tooltip sticky>{selectedPosko.jarak_kawah_km} km dari kawah Anak Krakatau</Tooltip>
          </Polyline>
        )}

        {showPosko &&
          poskoFeatures.map((feat) => {
            const p = feat.properties;
            const isSel = p.id === selectedId;
            return (
              <Marker
                key={p.id}
                position={[p.latitude, p.longitude]}
                icon={makePoskoIcon(p, isSel)}
                eventHandlers={{
                  click: () => onSelectPosko(p),
                }}
              >
                <Tooltip direction="top" offset={[0, -12]}>
                  <div className="text-xs">
                    <p className="font-bold">{p.nama_posko}</p>
                    <p>
                      {p.status_tampil} · Sisa {p.sisa_kapasitas} · {p.jarak_kawah_km} km
                    </p>
                  </div>
                </Tooltip>
              </Marker>
            );
          })}
      </MapContainer>

      <div
        role="group"
        aria-label="Pilih cepat peta dasar"
        className="absolute left-3 top-3 z-[450] flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 p-1 shadow-md backdrop-blur-sm sm:gap-1"
      >
        {BASEMAP_OPTIONS.slice(0, 3).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setBasemap(opt.id)}
            aria-pressed={basemap === opt.id}
            className={`min-h-[36px] shrink-0 rounded-full px-2 text-[11px] font-bold transition-colors sm:px-3 ${
              basemap === opt.id
                ? "bg-[#111111] text-[#C6F432]"
                : "text-[var(--ink)] hover:bg-[var(--paper)]"
            }`}
          >
            <span className="sm:hidden">{opt.shortLabel}</span>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        ))}
      </div>

      <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFitTrigger((v) => v + 1)}
            aria-label="Pusatkan peta ke Selat Sunda"
            title="Pusatkan Selat Sunda"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-md hover:bg-[var(--paper)]"
          >
            <Compass className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={geoLoading}
            aria-label="Gunakan lokasi saya"
            title="Lokasi Saya"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-md hover:bg-[var(--paper)] disabled:opacity-60"
          >
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setLayerMenuOpen((v) => !v)}
            aria-label="Atur lapisan peta"
            aria-expanded={layerMenuOpen}
            title="Lapisan Peta"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[#111111] text-[#C6F432] shadow-md hover:opacity-90"
          >
            <Layers className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {layerMenuOpen && (
          <div className="w-64 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3 text-xs shadow-xl">
            <p className="font-bold text-[var(--ink)]">Peta Dasar</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {BASEMAP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBasemap(opt.id)}
                  className={`min-h-[36px] rounded-[8px] border px-2 font-semibold ${
                    basemap === opt.id
                      ? "border-[#111111] bg-[#111111] text-[#C6F432]"
                      : "border-[var(--line)] text-[var(--ink)] hover:bg-[var(--paper)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <p className="mt-3 font-bold text-[var(--ink)]">Lapisan Overlay</p>
            <div className="mt-1.5 space-y-1.5">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showPosko}
                  onChange={(e) => setShowPosko(e.target.checked)}
                />
                <span>Marker Posko Evakuasi</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showZona}
                  onChange={(e) => setShowZona(e.target.checked)}
                />
                <span>Zona KRB 5/10/20 km &amp; 50 km</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showHimawari}
                  onChange={(e) => setShowHimawari(e.target.checked)}
                />
                <span>Citra Satelit / Awan (GIBS)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showTopografi}
                  onChange={(e) => setShowTopografi(e.target.checked)}
                />
                <span>Topografi / Elevasi (OpenTopo)</span>
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[450] flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 px-3 py-1.5 text-[11px] font-medium text-[var(--ink)] shadow-sm backdrop-blur-sm">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E5484D]" /> KRB 5-20 km
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#111111]" />{" "}
            Udara 50 km
          </span>
          <span className="inline-flex items-center gap-1 font-semibold">
            Radius aman: <span className="tabular-nums">{radiusAmanKm} km</span>
          </span>
        </div>

        {windSpeedKnots !== null && windSpeedKnots !== undefined && (
          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-[var(--ink)] shadow-sm">
            <Wind className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Angin {windSpeedKnots} kt</span>
          </div>
        )}
      </div>
    </div>
  );
}
