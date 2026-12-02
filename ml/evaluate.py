"""Evaluasi model LSTM per horizon (H+1..H+3), baseline persistensi, lonjakan, dan latensi."""

from __future__ import annotations

import json
import os
import pickle
import time
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error  # noqa: E402
from tensorflow import keras  # noqa: E402

ROOT_DIR = Path(__file__).resolve().parents[1]
PROCESSED_NPZ_PATH = ROOT_DIR / "data" / "processed" / "windows.npz"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"


def safe_mape(y_true: np.ndarray, y_pred: np.ndarray, eps: float = 1e-6) -> float:
    """Hitung MAPE (%) dengan pengaman pembagi nol."""
    denom = np.maximum(np.abs(y_true), eps)
    return float(np.mean(np.abs((y_true - y_pred) / denom)) * 100.0)


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Hitung RMSE, MAE, R2, dan MAPE pada skala AQI asli."""
    return {
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 4),
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 4),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
        "mape": round(safe_mape(y_true, y_pred), 4),
    }


def evaluate_model() -> dict[str, object]:
    """Evaluasi model terlatih pada test set kronologis terakhir 15%."""
    data = np.load(PROCESSED_NPZ_PATH)
    x_test, y_test_scaled = data["X_test"], data["y_test"]

    with (ARTIFACTS_DIR / "scaler_y.pkl").open("rb") as fy:
        scaler_y = pickle.load(fy)

    model = keras.models.load_model(ARTIFACTS_DIR / "model.keras")

    y_pred_scaled = model.predict(x_test, batch_size=64, verbose=0)
    y_true = scaler_y.inverse_transform(y_test_scaled)
    y_pred = scaler_y.inverse_transform(y_pred_scaled)

    # Baseline persistensi: nilai AQI terakhir pada window input (indeks fitur 0)
    last_aqi_scaled = x_test[:, -1, 0].reshape(-1, 1)
    last_aqi = scaler_y.inverse_transform(last_aqi_scaled)
    y_persist = np.repeat(last_aqi, y_true.shape[1], axis=1)

    per_horizon: dict[str, dict[str, float]] = {}
    baseline_per_horizon: dict[str, dict[str, float]] = {}
    horizons = ["H+1", "H+2", "H+3"]
    for idx, label in enumerate(horizons):
        per_horizon[label] = compute_metrics(y_true[:, idx], y_pred[:, idx])
        baseline_per_horizon[label] = compute_metrics(y_true[:, idx], y_persist[:, idx])

    rata_rata_model = {
        m: round(float(np.mean([per_horizon[h][m] for h in horizons])), 4)
        for m in ("rmse", "mae", "r2", "mape")
    }
    rata_rata_baseline = {
        m: round(float(np.mean([baseline_per_horizon[h][m] for h in horizons])), 4)
        for m in ("rmse", "mae", "r2", "mape")
    }

    # Evaluasi perilaku pada lonjakan (AQI aktual H+1 >= 100 atau top-5% perubahan H+1)
    lonjakan_abs_mask = y_true[:, 0] >= 100.0
    delta_h1 = np.abs(y_true[:, 0] - last_aqi.ravel())
    thresh_jump = float(np.percentile(delta_h1, 95))
    lonjakan_jump_mask = delta_h1 >= thresh_jump

    perilaku_lonjakan = {
        "aqi_tinggi_ge_100": {
            "jumlah_sampel": int(lonjakan_abs_mask.sum()),
            "metrik_h1": (
                compute_metrics(y_true[lonjakan_abs_mask, 0], y_pred[lonjakan_abs_mask, 0])
                if int(lonjakan_abs_mask.sum()) >= 5
                else None
            ),
        },
        "lonjakan_top_5_persen": {
            "ambang_delta_aqi": round(thresh_jump, 2),
            "jumlah_sampel": int(lonjakan_jump_mask.sum()),
            "metrik_h1_model": compute_metrics(
                y_true[lonjakan_jump_mask, 0], y_pred[lonjakan_jump_mask, 0]
            ),
            "metrik_h1_baseline": compute_metrics(
                y_true[lonjakan_jump_mask, 0], y_persist[lonjakan_jump_mask, 0]
            ),
        },
    }

    sample = tf_tensor = x_test[:1]
    for _ in range(10):
        _ = model(tf_tensor, training=False)
    latencies_ms: list[float] = []
    for i in range(200):
        sample = x_test[i % len(x_test) : (i % len(x_test)) + 1]
        t0 = time.perf_counter()
        _ = model(sample, training=False)
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    latensi = {
        "jumlah_uji": len(latencies_ms),
        "rata_rata_ms": round(float(np.mean(latencies_ms)), 3),
        "p95_ms": round(float(np.percentile(latencies_ms, 95)), 3),
    }

    # Plot aktual vs prediksi H+1 dan H+3 pada 240 jam pertama test set
    n_plot = min(240, len(y_true))
    fig, axes = plt.subplots(2, 1, figsize=(10, 6.5), dpi=150, sharex=True)
    for ax, idx, title in [
        (axes[0], 0, "Horizon H+1 (1 Jam ke Depan)"),
        (axes[1], 2, "Horizon H+3 (3 Jam ke Depan)"),
    ]:
        ax.plot(y_true[:n_plot, idx], label="Aktual", color="#111111", linewidth=1.8)
        ax.plot(
            y_pred[:n_plot, idx],
            label="Prediksi LSTM",
            color="#FF7E00",
            linestyle="--",
            linewidth=1.6,
        )
        ax.set_title(title)
        ax.set_ylabel("AQI US-EPA")
        ax.legend(loc="upper right")
        ax.grid(alpha=0.25)
    axes[1].set_xlabel("Jam ke- (pada 240 jam awal Test Set)")
    fig.tight_layout()
    fig.savefig(ARTIFACTS_DIR / "eval_actual_vs_pred.png")
    plt.close(fig)

    metrics_payload = {
        "jumlah_sampel_test": int(len(y_true)),
        "rentang_aqi_test": {
            "min": round(float(y_true.min()), 2),
            "max": round(float(y_true.max()), 2),
            "mean": round(float(y_true.mean()), 2),
        },
        "per_horizon": per_horizon,
        "rata_rata": rata_rata_model,
        "baseline_persistensi": {
            "per_horizon": baseline_per_horizon,
            "rata_rata": rata_rata_baseline,
        },
        "perilaku_lonjakan": perilaku_lonjakan,
        "latensi_inferensi": latensi,
    }
    (ARTIFACTS_DIR / "metrics.json").write_text(
        json.dumps(metrics_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return metrics_payload


if __name__ == "__main__":
    res = evaluate_model()
    print(json.dumps(res, indent=2, ensure_ascii=False))
