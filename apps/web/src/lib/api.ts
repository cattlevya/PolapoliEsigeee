import { z } from "zod";
import {
  AlertsResponseSchema,
  ApiErrorSchema,
  AqiCurrentSchema,
  AqiForecastSchema,
  AqiHistorySchema,
  HealthResponseSchema,
  IngestResultSchema,
  ModelMetricsResponseSchema,
  PoskoDetailResponseSchema,
  PoskoFeatureCollectionSchema,
  PoskoPropertiesSchema,
  TokenResponseSchema,
  UserMeSchema,
  ZonaFeatureCollectionSchema,
  type AlertsResponse,
  type AqiCurrent,
  type AqiForecast,
  type AqiHistory,
  type HealthResponse,
  type IngestResult,
  type ModelMetricsResponse,
  type PoskoDetailResponse,
  type PoskoFeatureCollection,
  type PoskoKondisiPayload,
  type PoskoPayload,
  type PoskoProperties,
  type TokenResponse,
  type UserMe,
  type ZonaFeatureCollection,
} from "./types";

export class ApiClientError extends Error {
  public readonly kode: string;
  public readonly statusCode: number;

  constructor(kode: string, pesan: string, statusCode: number) {
    super(pesan);
    this.kode = kode;
    this.statusCode = statusCode;
  }
}

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const raw: unknown = await response.json();
  if (!response.ok) {
    const parsedErr = ApiErrorSchema.safeParse(raw);
    if (parsedErr.success) {
      throw new ApiClientError(parsedErr.data.kode, parsedErr.data.pesan, response.status);
    }
    throw new ApiClientError(
      "PERMINTAAN_GAGAL",
      "Gagal memproses respons dari server.",
      response.status,
    );
  }

  return schema.parse(raw);
}

export function fetchHealth(): Promise<HealthResponse> {
  return apiRequest("/api/health", HealthResponseSchema);
}

export function loginRequest(email: string, password: string): Promise<TokenResponse> {
  return apiRequest("/api/auth/login", TokenResponseSchema, {
    method: "POST",
    body: { email, password },
  });
}

export function fetchMe(token: string): Promise<UserMe> {
  return apiRequest("/api/auth/me", UserMeSchema, { token });
}

export function fetchPoskoAll(
  params: {
    radiusAman?: number;
    wilayah?: string;
    status?: string;
    hanyaTersedia?: boolean;
    adaFaskes?: boolean;
  } = {},
): Promise<PoskoFeatureCollection> {
  const sp = new URLSearchParams();
  if (params.radiusAman !== undefined) sp.set("radius_aman", String(params.radiusAman));
  if (params.wilayah) sp.set("wilayah", params.wilayah);
  if (params.status) sp.set("status", params.status);
  if (params.hanyaTersedia) sp.set("hanya_tersedia", "true");
  if (params.adaFaskes) sp.set("ada_faskes", "true");
  const qs = sp.toString();
  return apiRequest(`/api/posko/all${qs ? `?${qs}` : ""}`, PoskoFeatureCollectionSchema);
}

export function fetchPoskoDetail(id: number, radiusAman = 20): Promise<PoskoDetailResponse> {
  return apiRequest(`/api/posko/${id}?radius_aman=${radiusAman}`, PoskoDetailResponseSchema);
}

export function createPosko(payload: PoskoPayload, token: string): Promise<PoskoProperties> {
  return apiRequest("/api/posko", PoskoPropertiesSchema, {
    method: "POST",
    body: payload,
    token,
  });
}

export function updatePosko(
  id: number,
  payload: Omit<PoskoPayload, "is_demo">,
  token: string,
): Promise<PoskoProperties> {
  return apiRequest(`/api/posko/${id}`, PoskoPropertiesSchema, {
    method: "PUT",
    body: payload,
    token,
  });
}

export function deletePosko(id: number, token: string): Promise<{ id: number; pesan: string }> {
  return apiRequest(`/api/posko/${id}`, z.object({ id: z.number(), pesan: z.string() }), {
    method: "DELETE",
    token,
  });
}

export function patchPoskoKondisi(
  id: number,
  payload: PoskoKondisiPayload,
  token: string,
): Promise<PoskoProperties> {
  return apiRequest(`/api/posko/${id}/kondisi`, PoskoPropertiesSchema, {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function fetchZona(): Promise<ZonaFeatureCollection> {
  return apiRequest("/api/zona", ZonaFeatureCollectionSchema);
}

export function fetchAqiCurrent(): Promise<AqiCurrent> {
  return apiRequest("/api/aqi/current", AqiCurrentSchema);
}

export function fetchAqiForecast(): Promise<AqiForecast> {
  return apiRequest("/api/aqi/forecast", AqiForecastSchema);
}

export function fetchAqiHistory(hours = 24): Promise<AqiHistory> {
  return apiRequest(`/api/aqi/history?hours=${hours}`, AqiHistorySchema);
}

export function fetchAlerts(radiusAman = 20): Promise<AlertsResponse> {
  return apiRequest(`/api/alerts?radius_aman=${radiusAman}`, AlertsResponseSchema);
}

export function fetchModelMetrics(token: string): Promise<ModelMetricsResponse> {
  return apiRequest("/api/model/metrics", ModelMetricsResponseSchema, { token });
}

export function triggerIngestRefresh(token: string): Promise<IngestResult> {
  return apiRequest("/api/ingest/refresh", IngestResultSchema, {
    method: "POST",
    token,
  });
}
