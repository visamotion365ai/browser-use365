"""Paths and environment for the Liquid Agent server.

Reads `liquid-agent/.env` once at import: real environment variables win.
No dependency on python-dotenv, so the server starts from a bare interpreter.
"""

from __future__ import annotations

import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = APP_DIR / "web"
DATA_DIR = APP_DIR / "data"
PROFILE_DIR = DATA_DIR / "browser-profile"


def load_env(path: Path | None = None) -> None:
    """Load KEY=VALUE lines from .env into os.environ without overriding real env."""
    env_file = path or (APP_DIR / ".env")
    if not env_file.exists():
        return
    for raw in env_file.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


load_env()


def _flag(name: str, default: str = "0") -> bool:
    return os.environ.get(name, default).strip().lower() in ("1", "true", "yes", "on")


HOST = os.environ.get("LIQUID_HOST", "127.0.0.1")
PORT = int(os.environ.get("LIQUID_PORT", "8787"))

# The browser outlives a run (keep_alive=True), so logins in PROFILE_DIR survive restarts.
HEADLESS = _flag("LIQUID_HEADLESS", "0")

MAX_STEPS_DEFAULT = int(os.environ.get("LIQUID_MAX_STEPS", "40"))
DEFAULT_MODEL = os.environ.get("LIQUID_MODEL", "openai:gpt-4o-mini").strip()
MODELS = [
    m.strip()
    for m in os.environ.get(
        "LIQUID_MODELS",
        "openai:gpt-4o-mini,anthropic:claude-sonnet-4-5,google:gemini-2.5-flash,deepseek:deepseek-chat",
    ).split(",")
    if m.strip()
]

FRAME_QUALITY = int(os.environ.get("LIQUID_FRAME_QUALITY", "55"))
FRAME_INTERVAL = float(os.environ.get("LIQUID_FRAME_INTERVAL", "0.7"))
IDLE_FRAME_INTERVAL = float(os.environ.get("LIQUID_IDLE_FRAME_INTERVAL", "2.0"))
