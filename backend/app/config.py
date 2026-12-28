import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"
WEBAPP_DIST = BASE_DIR.parent / "webapp" / "dist"


class Settings(BaseSettings):
    """Central application configuration.

    Environment variables override the defaults below, e.g.
    ``UCP_DATABASE_URL=postgresql+psycopg2://user:pass@localhost/ucp_wfp``.
    """

    model_config = SettingsConfigDict(
        env_prefix="UCP_",
        env_file=os.getenv("UCP_ENV_FILE", ".env"),
        extra="ignore",
    )

    app_name: str = "UCP WFP - Unified Campaign Platform"
    app_version: str = "1.0.0"
    debug: bool = False

    database_url: str = f"sqlite:///{BASE_DIR / 'data' / 'ucp_wfp.db'}"

    upload_dir: str = str(BASE_DIR / "uploads")
    max_audience_rows: int = 50_000
    allowed_audience_extensions: tuple[str, ...] = (".xlsx", ".csv")
    allowed_audio_extensions: tuple[str, ...] = (".mp3", ".wav")

    cors_origins: list[str] = ["*"]

    def ensure_directories(self) -> None:
        Path(self.upload_dir).mkdir(parents=True, exist_ok=True)
        (Path(self.upload_dir) / "audience").mkdir(parents=True, exist_ok=True)
        (Path(self.upload_dir) / "voice").mkdir(parents=True, exist_ok=True)
        (BASE_DIR / "data").mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_directories()
