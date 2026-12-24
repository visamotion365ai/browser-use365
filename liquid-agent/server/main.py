"""FastAPI app: PWA shell + WebSocket bridge to the browser-use agent."""

from __future__ import annotations

import contextlib
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import settings
from .runner import Runner

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

runner = Runner()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await runner.shutdown()


app = FastAPI(title="Liquid Agent", version="0.1.0", lifespan=lifespan)


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(settings.WEB_DIR / "index.html", headers={"Cache-Control": "no-cache"})


@app.get("/manifest.webmanifest")
async def manifest() -> FileResponse:
    return FileResponse(settings.WEB_DIR / "manifest.webmanifest", media_type="application/manifest+json")


@app.get("/sw.js")
async def service_worker() -> FileResponse:
    return FileResponse(settings.WEB_DIR / "sw.js", media_type="application/javascript", headers={"Cache-Control": "no-cache"})


@app.get("/api/state")
async def api_state() -> dict:
    return runner.snapshot()


@app.post("/api/stop-browser")
async def api_stop_browser() -> dict:
    await runner.stop_browser()
    return runner.snapshot()


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket) -> None:
    await ws.accept()
    runner.bus.clients.add(ws)
    try:
        for msg in list(runner.bus.history):
            with contextlib.suppress(Exception):
                await ws.send_json(msg)
        await ws.send_json({"type": "state", "ts": time.time(), **runner.snapshot()})

        while True:
            data = await ws.receive_json()
            kind = data.get("type") if isinstance(data, dict) else None
            try:
                if kind == "run":
                    await runner.start_run(data.get("task", ""), data.get("model"), data.get("max_steps"))
                elif kind == "stop":
                    await runner.stop_run()
                elif kind == "ping":
                    await ws.send_json({"type": "pong", "ts": time.time()})
            except Exception as e:
                await ws.send_json({"type": "error", "ts": time.time(), "text": f"{type(e).__name__}: {e}"})
    except WebSocketDisconnect:
        pass
    except Exception as e:  # broken pipe, malformed frame
        logging.getLogger("liquid.ws").debug("socket closed: %s", e)
    finally:
        runner.bus.clients.discard(ws)


app.mount("/static", StaticFiles(directory=settings.WEB_DIR), name="static")


def main() -> None:
    import uvicorn

    uvicorn.run("server.main:app", host=settings.HOST, port=settings.PORT, log_level="info")


if __name__ == "__main__":
    main()
