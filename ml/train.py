"""Pelatihan model LSTM multi-step (H+1..H+3) sesuai PRD §10."""

from __future__ import annotations

import json
import os
import random
from datetime import UTC, datetime
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import tensorflow as tf  # noqa: E402
from tensorflow import keras  # noqa: E402

ROOT_DIR = Path(__file__).resolve().parents[1]
PROCESSED_NPZ_PATH = ROOT_DIR / "data" / "processed" / "windows.npz"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

SEED = 42
MODEL_VERSION = "lstm_aqi_v1"


def set_reproducibility(seed: int = SEED) -> None:
    """Tetapkan seed acak untuk Python, NumPy, dan TensorFlow."""
    random.seed(seed)
    np.random.seed(seed)
    tf.keras.utils.set_random_seed(seed)


def build_model(lookback: int = 24, n_features: int = 8, horizon: int = 3) -> keras.Model:
    """Bangun arsitektur Sequential LSTM(64) -> Dropout(0.2) -> Dense(32) -> Dense(3)."""
    model = keras.Sequential(
        [
            keras.layers.Input(shape=(lookback, n_features)),
            keras.layers.LSTM(64),
            keras.layers.Dropout(0.2),
            keras.layers.Dense(32, activation="relu"),
            keras.layers.Dense(horizon, activation="linear"),
        ]
    )
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-3),
        loss=keras.losses.Huber(delta=1.0),
        metrics=["mae"],
    )
    return model


def train_model() -> dict[str, object]:
    """Latih model dari windows.npz dan simpan model.keras, kurva loss, serta config.json."""
    if not PROCESSED_NPZ_PATH.exists():
        raise FileNotFoundError(
            f"Berkas window tidak ditemukan di '{PROCESSED_NPZ_PATH}'. "
            "Jalankan 'python ml/preprocess.py' terlebih dahulu."
        )

    set_reproducibility(SEED)
    data = np.load(PROCESSED_NPZ_PATH)
    x_train, y_train = data["X_train"], data["y_train"]
    x_val, y_val = data["X_val"], data["y_val"]

    model = build_model(
        lookback=int(x_train.shape[1]),
        n_features=int(x_train.shape[2]),
        horizon=int(y_train.shape[1]),
    )

    early_stop = keras.callbacks.EarlyStopping(
        monitor="val_loss",
        patience=10,
        restore_best_weights=True,
    )

    history = model.fit(
        x_train,
        y_train,
        validation_data=(x_val, y_val),
        batch_size=64,
        epochs=50,
        callbacks=[early_stop],
        shuffle=False,
        verbose=2,
    )

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    model_path = ARTIFACTS_DIR / "model.keras"
    model.save(model_path)

    fig, ax = plt.subplots(figsize=(8, 4.5), dpi=150)
    ax.plot(history.history["loss"], label="Train Huber Loss", color="#111111", linewidth=2)
    ax.plot(
        history.history["val_loss"],
        label="Val Huber Loss",
        color="#FF7E00",
        linestyle="--",
        linewidth=2,
    )
    ax.set_title("Kurva Pelatihan LSTM — Krakatau Sentinel")
    ax.set_xlabel("Epoch")
    ax.set_ylabel("Huber Loss (delta=1.0)")
    ax.legend()
    ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(ARTIFACTS_DIR / "loss_curve.png")
    plt.close(fig)

    prep_path = ARTIFACTS_DIR / "preprocess_report.json"
    prep_report = json.loads(prep_path.read_text(encoding="utf-8")) if prep_path.exists() else {}

    best_epoch = int(np.argmin(history.history["val_loss"]) + 1)
    config_payload = {
        "versi_model": MODEL_VERSION,
        "tanggal_latih": datetime.now(UTC).isoformat(),
        "seed": SEED,
        "dataset_sha256": prep_report.get("dataset_sha256"),
        "titik_terinterpolasi": prep_report.get("titik_terinterpolasi"),
        "hiperparameter": {
            "lookback": int(x_train.shape[1]),
            "n_features": int(x_train.shape[2]),
            "horizon": int(y_train.shape[1]),
            "lstm_units": 64,
            "dropout": 0.2,
            "dense_units": 32,
            "loss": "Huber(delta=1.0)",
            "optimizer": "Adam(lr=0.001)",
            "batch_size": 64,
            "max_epochs": 50,
            "early_stopping_patience": 10,
            "epoch_terbaik": best_epoch,
            "total_epoch_dijalankan": len(history.history["loss"]),
        },
        "jumlah_sampel": {
            "train": int(x_train.shape[0]),
            "val": int(x_val.shape[0]),
            "test": int(data["X_test"].shape[0]),
        },
        "best_val_loss": float(min(history.history["val_loss"])),
    }
    (ARTIFACTS_DIR / "config.json").write_text(
        json.dumps(config_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return config_payload


if __name__ == "__main__":
    cfg = train_model()
    print(json.dumps(cfg, indent=2, ensure_ascii=False))
