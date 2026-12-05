from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    mock_inference: bool = False
    class_model_path: str = "models/class_model.pkl"
    rsl_model_path: str = "models/rsl_model.pkl"
    class_labels: str = ""
    database_path: str = "data/readings.db"
    cors_origins: str = "*"
    # A Safe batch with less shelf life than this still raises an alert.
    low_rsl_minutes: float = 240
    # Demo team account, created on first start. Empty password = no account.
    demo_email: str = "quality@rasd.app"
    demo_name: str = "Karim B."
    demo_password: str = ""
    # Returns the password reset token to the app instead of emailing it. Prototype only.
    prototype_password_reset: bool = False

    def resolve(self, path: str) -> Path:
        """Relative paths are relative to backend/, not to the shell's working directory."""
        p = Path(path)
        return p if p.is_absolute() else BACKEND_DIR / p
