import { z } from "zod";

export const ApiErrorSchema = z.object({
  kode: z.string(),
  pesan: z.string(),
});

export const StatusPoskoSchema = z.enum(["Berisiko", "Penuh", "Waspada", "Aman"]);
export type StatusPosko = z.infer<typeof StatusPoskoSchema>;

export const StatusLogistikSchema = z.enum(["Aman", "Menipis", "Kritis"]);
export type StatusLogistik = z.infer<typeof StatusLogistikSchema>;

export const HealthResponseSchema = z.object({
  status: z.string(),
  database: z.string(),
  umur_data_menit: z.number().nullable(),
  versi_model: z.string(),
  model_mode: z.string(),
  scheduler_aktif: z.boolean().optional(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const UserMeSchema = z.object({
  id: z.number(),
  email: z.string(),
  peran: z.enum(["bpbd", "pic"]),
  posko_id: z.number().nullable(),
});
export type UserMe = z.infer<typeof UserMeSchema>;

export const TokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in_minutes: z.number(),
  pengguna: UserMeSchema,
});
export type TokenResponse = z.infer<typeof TokenResponseSchema>;

export const PoskoPropertiesSchema = z.object({
  id: z.number(),
  nama_posko: z.string(),
  wilayah: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  kapasitas_total: z.number(),
  jumlah_pengungsi: z.number(),
  sisa_kapasitas: z.number(),
  persentase_keterisian: z.number(),
  status_logistik: StatusLogistikSchema,
  fasilitas_medis: z.boolean(),
  kontak_pic: z.string(),
  catatan: z.string().nullable(),
  diperbarui_pada: z.string(),
  is_demo: z.boolean(),
  jarak_kawah_km: z.number(),
  status_tampil: StatusPoskoSchema,
});
export type PoskoProperties = z.infer<typeof PoskoPropertiesSchema>;

export const PoskoGeoJsonFeatureSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.object({
    type: z.literal("Point"),
    coordinates: z.tuple([z.number(), z.number()]),
  }),
  properties: PoskoPropertiesSchema,
});
export type PoskoGeoJsonFeature = z.infer<typeof PoskoGeoJsonFeatureSchema>;

export const PoskoFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  radius_aman_km: z.number(),
  jumlah_total: z.number(),
  features: z.array(PoskoGeoJsonFeatureSchema),
});
export type PoskoFeatureCollection = z.infer<typeof PoskoFeatureCollectionSchema>;

export const AuditPoskoSchema = z.object({
  id: z.number(),
  posko_id: z.number(),
  pengguna_id: z.number(),
  email_pengguna: z.string().nullable().optional(),
  waktu: z.string(),
  nilai_lama: z.record(z.unknown()),
  nilai_baru: z.record(z.unknown()),
});
export type AuditPosko = z.infer<typeof AuditPoskoSchema>;

export const PoskoDetailResponseSchema = z.object({
  posko: PoskoPropertiesSchema,
  riwayat_audit: z.array(AuditPoskoSchema),
});
export type PoskoDetailResponse = z.infer<typeof PoskoDetailResponseSchema>;

export const ZonaFeatureSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.object({
    type: z.string(),
    coordinates: z.unknown(),
  }),
  properties: z.object({
    kode: z.string(),
    tipe: z.string(),
    nama: z.string(),
    radius_km: z.number(),
    warna: z.string(),
    tindakan: z.string(),
  }),
});

export const ZonaFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  pusat_kawah: z.object({
    latitude: z.number(),
    longitude: z.number(),
  }),
  features: z.array(ZonaFeatureSchema),
});
export type ZonaFeatureCollection = z.infer<typeof ZonaFeatureCollectionSchema>;

export const AqiCurrentSchema = z.object({
  waktu: z.string(),
  aqi_us: z.number(),
  kategori: z.string(),
  kode_warna: z.string(),
  saran: z.string(),
  pm25: z.number(),
  pm10: z.number(),
  so2: z.number(),
  co: z.number(),
  wind_speed: z.number(),
  temp_c: z.number(),
  humidity_pct: z.number(),
  sumber: z.string(),
  diinterpolasi: z.boolean(),
  umur_data_menit: z.number(),
  data_usang: z.boolean(),
  label_cakupan: z.string(),
});
export type AqiCurrent = z.infer<typeof AqiCurrentSchema>;

export const AqiForecastHorizonSchema = z.object({
  horizon: z.enum(["H+1", "H+2", "H+3"]),
  waktu_target: z.string(),
  aqi_prediksi: z.number(),
  kategori: z.string(),
  kode_warna: z.string(),
  tren: z.enum(["naik", "turun", "stabil"]),
});
export type AqiForecastHorizon = z.infer<typeof AqiForecastHorizonSchema>;

export const AqiForecastSchema = z.object({
  waktu_dasar: z.string(),
  dibuat_pada: z.string(),
  versi_model: z.string(),
  model_mode: z.string(),
  is_demo: z.boolean(),
  data_usang: z.boolean(),
  label_cakupan: z.string(),
  prakiraan: z.array(AqiForecastHorizonSchema),
});
export type AqiForecast = z.infer<typeof AqiForecastSchema>;

export const AqiHistoryPointSchema = z.object({
  waktu: z.string(),
  aqi_aktual: z.number(),
  pm25: z.number(),
  pm10: z.number(),
  so2: z.number(),
  co: z.number(),
  wind_speed: z.number(),
  temp_c: z.number(),
  humidity_pct: z.number(),
  h1_prediksi: z.number().nullable(),
  h2_prediksi: z.number().nullable(),
  h3_prediksi: z.number().nullable(),
  diinterpolasi: z.boolean(),
});
export type AqiHistoryPoint = z.infer<typeof AqiHistoryPointSchema>;

export const AqiHistorySchema = z.object({
  hours: z.number(),
  jumlah_titik: z.number(),
  data: z.array(AqiHistoryPointSchema),
});
export type AqiHistory = z.infer<typeof AqiHistorySchema>;

export const AlertItemSchema = z.object({
  id: z.string(),
  tingkat: z.enum(["darurat", "waspada", "info"]),
  judul: z.string(),
  pesan: z.string(),
  waktu: z.string(),
  sumber: z.string(),
});
export type AlertItem = z.infer<typeof AlertItemSchema>;

export const AlertsResponseSchema = z.object({
  jumlah: z.number(),
  alerts: z.array(AlertItemSchema),
});
export type AlertsResponse = z.infer<typeof AlertsResponseSchema>;

export const HorizonMetricSchema = z.object({
  rmse: z.number(),
  mae: z.number(),
  r2: z.number(),
  mape: z.number(),
});

export const ModelMetricsResponseSchema = z.object({
  metrik: z.object({
    jumlah_sampel_test: z.number(),
    rentang_aqi_test: z.object({
      min: z.number(),
      max: z.number(),
      mean: z.number(),
    }),
    per_horizon: z.object({
      "H+1": HorizonMetricSchema,
      "H+2": HorizonMetricSchema,
      "H+3": HorizonMetricSchema,
    }),
    rata_rata: HorizonMetricSchema,
    baseline_persistensi: z.object({
      per_horizon: z.object({
        "H+1": HorizonMetricSchema,
        "H+2": HorizonMetricSchema,
        "H+3": HorizonMetricSchema,
      }),
      rata_rata: HorizonMetricSchema,
    }),
    perilaku_lonjakan: z.object({
      aqi_tinggi_ge_100: z.object({
        jumlah_sampel: z.number(),
        metrik_h1: HorizonMetricSchema,
      }),
      lonjakan_top_5_persen: z.object({
        ambang_delta_aqi: z.number(),
        jumlah_sampel: z.number(),
        metrik_h1_model: HorizonMetricSchema,
        metrik_h1_baseline: HorizonMetricSchema,
      }),
    }),
    latensi_inferensi: z.object({
      jumlah_uji: z.number(),
      rata_rata_ms: z.number(),
      p95_ms: z.number(),
    }),
  }),
  konfigurasi: z.record(z.unknown()),
});
export type ModelMetricsResponse = z.infer<typeof ModelMetricsResponseSchema>;

export const IngestResultSchema = z.object({
  sukses: z.boolean(),
  baris_diambil: z.number(),
  baris_disimpan: z.number(),
  waktu_terbaru: z.string().nullable(),
  prediksi_tersimpan: z.boolean(),
  versi_model: z.string().nullable(),
  pesan: z.string(),
});
export type IngestResult = z.infer<typeof IngestResultSchema>;

export interface PoskoPayload {
  nama_posko: string;
  wilayah: string;
  latitude: number;
  longitude: number;
  kapasitas_total: number;
  jumlah_pengungsi: number;
  status_logistik: StatusLogistik;
  fasilitas_medis: boolean;
  kontak_pic: string;
  catatan?: string | null;
  is_demo?: boolean;
}

export interface PoskoKondisiPayload {
  jumlah_pengungsi: number;
  status_logistik: StatusLogistik;
  fasilitas_medis: boolean;
  catatan?: string | null;
}
