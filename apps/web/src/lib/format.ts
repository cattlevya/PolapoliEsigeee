import type { StatusPosko } from "./types";

export const CRATER_LAT = -6.1021;
export const CRATER_LON = 105.423;

export function formatWibDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)} WIB`;
}

export function formatWibHour(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const diffMin = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} hari lalu`;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function getAqiColors(kodeWarna: string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (kodeWarna) {
    case "aqi-baik":
      return { bg: "#00E400", text: "#111111", border: "#00B800" };
    case "aqi-sedang":
      return { bg: "#FFFF00", text: "#111111", border: "#D4C800" };
    case "aqi-sensitif":
      return { bg: "#FF7E00", text: "#111111", border: "#CC6400" };
    case "aqi-tidak-sehat":
      return { bg: "#FF0000", text: "#FFFFFF", border: "#C40000" };
    case "aqi-sangat-tidak-sehat":
      return { bg: "#8F3F97", text: "#FFFFFF", border: "#6E2E75" };
    case "aqi-berbahaya":
      return { bg: "#7E0023", text: "#FFFFFF", border: "#590019" };
    default:
      return { bg: "#F4F4F1", text: "#111111", border: "#E3E3DE" };
  }
}

export function getStatusColor(status: StatusPosko): {
  fill: string;
  text: string;
  ring: string;
} {
  switch (status) {
    case "Aman":
      return { fill: "#C6F432", text: "#111111", ring: "#111111" };
    case "Waspada":
      return { fill: "#F2A93B", text: "#111111", ring: "#B57414" };
    case "Berisiko":
      return { fill: "#C62828", text: "#FFFFFF", ring: "#8E1A1A" };
    case "Penuh":
      return { fill: "#3A3A3A", text: "#FFFFFF", ring: "#111111" };
  }
}

export function buildGoogleMapsRouteUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

export function downloadGeoJson(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/geo+json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
