"""Preprocessing deret waktu AQI tanpa kebocoran data (anti-leakage)."""

from __future__ import annotations

import hashlib
import json
import pickle
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler

ROOT_DIR = Path(__file__).resolve().parents[1]
RAW_CSV_PATH = ROOT_DIR / "data" / "raw" / "aqi_hourly.csv"
PROCESSED_NPZ_PATH = ROOT_DIR / "data" / "processed" / "windows.npz"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

FEATURE_COLS: list[str] = [
    "aqi_us",
    "pm25",
    "pm10",
    "so2",
    "co",
    "wind_speed",
    "temp_c",
    "humidity_pct",
]
TARGET_COL = "aqi_us"
LOOKBACK = 24
HORIZON = 3


def validate_and_interpolate(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Validasi kolom, rentang nilai, dan lakukan interpolasi linier berbasis waktu."""
    required = {"waktu", *FEATURE_COLS}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Kolom wajib tidak lengkap pada dataset: {sorted(missing)}")

    work = df.copy()
    work["waktu"] = pd.to_datetime(work["waktu"])
    work = work.sort_values("waktu").drop_duplicates(subset=["waktu"]).set_index("waktu")

    for col in FEATURE_COLS:
        work[col] = pd.to_numeric(work[col], errors="coerce")

    if (work["aqi_us"].dropna() < 0).any() or (work["aqi_us"].dropna() > 500).any():
        raise ValueError("Nilai aqi_us berada di luar rentang valid US-EPA [0, 500].")
    for nonneg_col in ("pm25", "pm10", "so2", "co", "wind_speed"):
        if (work[nonneg_col].dropna() < 0).any():
            raise ValueError(f"Nilai kolom {nonneg_col} tidak boleh negatif.")
    if (work["humidity_pct"].dropna() < 0).any() or (work["humidity_pct"].dropna() > 100).any():
        raise ValueError("Nilai humidity_pct harus berada di rentang [0, 100].")

    interpolated_counts = {col: int(work[col].isna().sum()) for col in FEATURE_COLS}
    work[FEATURE_COLS] = work[FEATURE_COLS].interpolate(method="time")
    work[FEATURE_COLS] = work[FEATURE_COLS].bfill().ffill()

    if work[FEATURE_COLS].isna().any().any():
        raise ValueError("Masih terdapat nilai kosong setelah interpolasi linier.")

    return work, interpolated_counts


def chronological_split(
    df: pd.DataFrame, train_ratio: float = 0.70, val_ratio: float = 0.15
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Bagi dataframe secara kronologis 70/15/15 tanpa shuffle."""
    n = len(df)
    if n < LOOKBACK + HORIZON + 30:
        raise ValueError(f"Jumlah baris terlalu sedikit ({n}) untuk windowing 24->3.")

    train_end = int(n * train_ratio)
    val_end = int(n * (train_ratio + val_ratio))
    return df.iloc[:train_end].copy(), df.iloc[train_end:val_end].copy(), df.iloc[val_end:].copy()


def create_windows(
    scaled_x: np.ndarray,
    scaled_y: np.ndarray,
    timestamps: np.ndarray,
    lookback: int = LOOKBACK,
    horizon: int = HORIZON,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Buat sliding window (N, 24, 8) -> (N, 3) dengan stempel waktu akhir input."""
    xs: list[np.ndarray] = []
    ys: list[np.ndarray] = []
    ts: list[np.int64] = []
    total = len(scaled_x)
    for i in range(lookback, total - horizon + 1):
        xs.append(scaled_x[i - lookback : i])
        ys.append(scaled_y[i : i + horizon])
        ts.append(timestamps[i - 1])
    return np.asarray(xs, dtype=np.float32), np.asarray(ys, dtype=np.float32), np.asarray(ts)


def run_preprocessing(csv_path: Path = RAW_CSV_PATH) -> dict[str, Any]:
    """Jalankan pipeline preprocessing penuh dari data/raw/aqi_hourly.csv."""
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Dataset riil tidak ditemukan di '{csv_path}'. "
            "Jalankan 'python ml/fetch_dataset.py' atau sediakan CSV riil terlebih dahulu. "
            "Sistem dilarang membuat data sintetis."
        )

    raw_df = pd.read_csv(csv_path)
    clean_df, interp_counts = validate_and_interpolate(raw_df)

    train_df, val_df, test_df = chronological_split(clean_df)

    # Fit scaler HANYA pada data latih (anti-kebocoran)
    scaler_x = MinMaxScaler(feature_range=(0.0, 1.0))
    scaler_y = MinMaxScaler(feature_range=(0.0, 1.0))

    scaler_x.fit(train_df[FEATURE_COLS].to_numpy(dtype=np.float32))
    scaler_y.fit(train_df[[TARGET_COL]].to_numpy(dtype=np.float32))

    def _transform_split(
        split_df: pd.DataFrame,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        sx = scaler_x.transform(split_df[FEATURE_COLS].to_numpy(dtype=np.float32))
        sy = scaler_y.transform(split_df[[TARGET_COL]].to_numpy(dtype=np.float32)).ravel()
        ts = split_df.index.asi8
        return create_windows(sx, sy, ts)

    x_train, y_train, t_train = _transform_split(train_df)
    x_val, y_val, t_val = _transform_split(val_df)
    x_test, y_test, t_test = _transform_split(test_df)

    # Pastikan urutan kronologis ketat tanpa tumpang tindih
    assert int(t_train.max()) < int(t_val.min()), "Kebocoran waktu antara train dan val."
    assert int(t_val.max()) < int(t_test.min()), "Kebocoran waktu antara val dan test."

    PROCESSED_NPZ_PATH.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    np.savez_compressed(
        PROCESSED_NPZ_PATH,
        X_train=x_train,
        y_train=y_train,
        t_train=t_train,
        X_val=x_val,
        y_val=y_val,
        t_val=t_val,
        X_test=x_test,
        y_test=y_test,
        t_test=t_test,
    )

    with (ARTIFACTS_DIR / "scaler_x.pkl").open("wb") as fx:
        pickle.dump(scaler_x, fx)
    with (ARTIFACTS_DIR / "scaler_y.pkl").open("wb") as fy:
        pickle.dump(scaler_y, fy)

    dataset_sha256 = hashlib.sha256(csv_path.read_bytes()).hexdigest()
    report = {
        "dataset_path": str(csv_path),
        "dataset_sha256": dataset_sha256,
        "jumlah_baris_bersih": int(len(clean_df)),
        "titik_terinterpolasi": interp_counts,
        "total_terinterpolasi": int(sum(interp_counts.values())),
        "split_baris": {
            "train": int(len(train_df)),
            "val": int(len(val_df)),
            "test": int(len(test_df)),
        },
        "window_shape": {
            "X_train": list(x_train.shape),
            "y_train": list(y_train.shape),
            "X_val": list(x_val.shape),
            "y_val": list(y_val.shape),
            "X_test": list(x_test.shape),
            "y_test": list(y_test.shape),
        },
    }
    (ARTIFACTS_DIR / "preprocess_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return report


if __name__ == "__main__":
    summary = run_preprocessing()
    print(json.dumps(summary, indent=2, ensure_ascii=False))
