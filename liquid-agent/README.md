# Liquid Agent

An Apple Liquid Glass PWA on top of the [browser-use](https://github.com/browser-use/browser-use) agent.

One kept-alive local Chromium, one agent at a time, live browser frames and step logs streamed into an installable web app.

## Run

```bash
cd liquid-agent
uv sync
cp .env.example .env        # put a provider key in .env
uv run python -m server.main
```

Open http://127.0.0.1:8787 — on iOS/Android "Add to Home Screen" installs it as a standalone PWA.

## How it works

| Piece | File | Notes |
| --- | --- | --- |
| Runner | `server/runner.py` | `Browser("chromium", keep_alive=True, user_data_dir=data/browser-profile)` — the browser survives runs and restarts, so logins stick. |
| Events | `server/runner.py` | `browser-use` step lines are captured from the `browser_use` logger; live frames come from `browser.cdp("Page.captureScreenshot")`. |
| Server | `server/main.py` | FastAPI: `/`, `/manifest.webmanifest`, `/sw.js`, `/static/*`, `/api/state`, `/api/stop-browser`, `WS /ws`. |
| PWA | `web/` | `index.html` + `styles.css` (glass, aurora, light/dark) + `app.js` (WebSocket client) + `sw.js` + `manifest.webmanifest`. |
| Icons | `scripts/make_icons.py` | Stdlib-only PNG writer; `uv run python scripts/make_icons.py` regenerates `web/icons/`. |

## WebSocket protocol

Client → server: `{type:"run", task, model?, max_steps?}`, `{type:"stop"}`, `{type:"ping"}`.
Server → client: `state`, `run`, `log`, `frame` (`jpeg` base64), `result`, `error`, `browser`, `pong`.

## Settings

All in `server/settings.py`, overridable by env or `.env`: `LIQUID_MODEL`, `LIQUID_MODELS`, `LIQUID_MAX_STEPS`, `LIQUID_HOST`, `LIQUID_PORT`, `LIQUID_HEADLESS`, `LIQUID_FRAME_QUALITY`, `LIQUID_FRAME_INTERVAL`.

Model strings are Pydantic AI model strings: `openai:gpt-4o-mini`, `anthropic:claude-sonnet-4-5`, `google:gemini-2.5-flash`, `deepseek:deepseek-chat`.
