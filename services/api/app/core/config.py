from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Konfigurasi aplikasi backend Krakatau Sentinel dari environment variables."""

    app_name: str = "Krakatau Sentinel API"
    app_version: str = "0.1.0"
    database_url: str = Field(default="sqlite:///./krakatau_sentinel.db")
    jwt_secret: str = Field(default="dev-only-change-me-in-env-min-32-chars")
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60
    cors_origins: str = "http://localhost:3000"
    model_mode: str = "real"
    artifacts_dir: Path = Path("../../ml/artifacts")
    log_level: str = "INFO"
    enable_scheduler: bool = True
    login_rate_limit_max: int = 10
    login_rate_limit_window_sec: int = 60
    ingest_timeout_sec: float = 15.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Daftar origin CORS yang diizinkan."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_sqlite(self) -> bool:
        """True jika memakai fallback SQLite lokal."""
        return self.database_url.startswith("sqlite")

    @property
    def resolved_artifacts_dir(self) -> Path:
        """Kembalikan path direktori artefak ML yang valid dari CWD mana pun."""
        if self.artifacts_dir.exists():
            return self.artifacts_dir
        repo_root = Path(__file__).resolve().parents[4]
        return repo_root / "ml" / "artifacts"

    @property
    def resolved_raw_csv_path(self) -> Path:
        """Kembalikan path dataset historis mentah untuk bootstrap cadangan."""
        repo_root = Path(__file__).resolve().parents[4]
        return repo_root / "data" / "raw" / "aqi_hourly.csv"


@lru_cache
def get_settings() -> Settings:
    """Ambil instance konfigurasi yang di-cache."""
    return Settings()
