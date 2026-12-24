"""Run orchestration: one kept-alive browser, one agent at a time, live events.

The browser is created once with `keep_alive=True` and a persistent profile dir,
so logins and tabs survive between runs and between server restarts
(https://docs.browser-use.com/open-source/browsers#keep-a-browser-between-runs).
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import time
import uuid
from collections import deque
from typing import Any

from fastapi import WebSocket

from . import settings

log = logging.getLogger("liquid.runner")


class EventBus:
    """Fan-out from the runner to every connected PWA client."""

    def __init__(self) -> None:
        self.clients: set[WebSocket] = set()
        self.history: deque[dict[str, Any]] = deque(maxlen=300)

    async def publish(self, kind: str, data: dict[str, Any] | None = None) -> None:
        msg: dict[str, Any] = {"type": kind, "ts": time.time()}
        if data:
            msg.update(data)
        if kind != "frame":
            self.history.append(msg)
        dead: list[WebSocket] = []
        for ws in list(self.clients):
            try:
                await ws.send_json(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)


class StepLogHandler(logging.Handler):
    """Forward browser-use step lines to the bus — the documented live watch."""

    def __init__(self, emit) -> None:
        super().__init__(level=logging.INFO)
        self._emit = emit
        self._loop: asyncio.AbstractEventLoop | None = None

    def bind(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def emit(self, record: logging.LogRecord) -> None:
        loop = self._loop
        if loop is None or loop.is_closed():
            return
        if not record.name.startswith("browser_use"):
            return
        try:
            text = record.getMessage()
        except Exception:
            return
        with contextlib.suppress(RuntimeError):
            loop.call_soon_threadsafe(asyncio.ensure_future, self._emit(record.levelname.lower(), text))


class Runner:
    def __init__(self) -> None:
        self.bus = EventBus()
        self.browser: Any | None = None
        self.browser_ready = False
        self.state = "idle"  # idle | running | stopping
        self.model = settings.DEFAULT_MODEL
        self.max_steps = settings.MAX_STEPS_DEFAULT
        self.current: dict[str, Any] | None = None
        self.result: dict[str, Any] | None = None
        self.error: str | None = None
        self.runs: deque[dict[str, Any]] = deque(maxlen=25)
        self._task: asyncio.Task | None = None
        self._pump: asyncio.Task | None = None
        self._frames_sent = 0

    # ---------- state ----------

    def snapshot(self) -> dict[str, Any]:
        return {
            "state": self.state,
            "browser": "ready" if self.browser_ready else "down",
            "headless": settings.HEADLESS,
            "model": self.model,
            "models": settings.MODELS,
            "max_steps": self.max_steps,
            "current": self.current,
            "result": self.result,
            "error": self.error,
            "runs": list(self.runs),
            "frames": self._frames_sent,
        }

    async def _publish_state(self) -> None:
        await self.bus.publish("state", self.snapshot())

    # ---------- browser ----------

    async def ensure_browser(self) -> Any:
        if self.browser_ready and self.browser is not None:
            return self.browser
        from browser_use import Browser

        settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
        settings.PROFILE_DIR.mkdir(parents=True, exist_ok=True)
        await self.bus.publish("log", {"level": "info", "text": "starting local Chromium (persistent profile)"})
        self.browser = Browser(
            "chromium",
            headless=settings.HEADLESS,
            user_data_dir=str(settings.PROFILE_DIR),
            keep_alive=True,
        )
        await self.browser.start()
        self.browser_ready = True
        self._ensure_pump()
        await self.bus.publish("browser", {"browser": "ready", "kind": "chromium", "headless": settings.HEADLESS})
        return self.browser

    async def stop_browser(self) -> None:
        if self._pump is not None:
            self._pump.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self._pump
            self._pump = None
        if self.browser is not None:
            with contextlib.suppress(Exception):
                await self.browser.stop()
        self.browser = None
        self.browser_ready = False
        await self.bus.publish("browser", {"browser": "down"})

    # ---------- live frames ----------

    def _ensure_pump(self) -> None:
        if self._pump is None or self._pump.done():
            self._pump = asyncio.create_task(self._pump_frames())

    async def _pump_frames(self) -> None:
        while self.browser_ready and self.browser is not None:
            try:
                shot = await asyncio.to_thread(
                    self.browser.cdp,
                    "Page.captureScreenshot",
                    format="jpeg",
                    quality=settings.FRAME_QUALITY,
                )
                data = shot.get("data") if isinstance(shot, dict) else None
                if data:
                    self._frames_sent += 1
                    await self.bus.publish("frame", {"jpeg": data, "n": self._frames_sent})
            except asyncio.CancelledError:
                raise
            except Exception as e:  # a closed tab, a navigating page: try again next tick
                log.debug("frame failed: %s", e)
                await asyncio.sleep(1.0)
            await asyncio.sleep(settings.FRAME_INTERVAL if self.state == "running" else settings.IDLE_FRAME_INTERVAL)

    # ---------- runs ----------

    async def start_run(self, task: str, model: str | None = None, max_steps: int | None = None) -> dict[str, Any]:
        task = (task or "").strip()
        if not task:
            raise ValueError("task is empty")
        if self.state == "running":
            raise RuntimeError("a run is already active — stop it first")
        await self.ensure_browser()

        model = (model or self.model or settings.DEFAULT_MODEL).strip()
        steps = int(max_steps or self.max_steps or settings.MAX_STEPS_DEFAULT)
        run_id = uuid.uuid4().hex[:8]

        self.model = model
        self.max_steps = steps
        self.state = "running"
        self.result = None
        self.error = None
        self.current = {"id": run_id, "task": task, "model": model, "max_steps": steps, "started": time.time()}
        await self.bus.publish("run", {"state": "running", **self.current})
        self._task = asyncio.create_task(self._run(run_id, task, model, steps))
        return self.current

    async def _run(self, run_id: str, task: str, model: str, max_steps: int) -> None:
        from browser_use import Agent

        logger = logging.getLogger("browser_use")
        handler = StepLogHandler(self._emit_log)
        handler.bind(asyncio.get_running_loop())
        logger.addHandler(handler)

        started = time.time()
        try:
            agent = Agent(task=task, llm=model, browser=self.browser)
            history = await agent.run(max_steps=max_steps)
            text = _final_text(history)
            self.result = {
                "id": run_id,
                "task": task,
                "model": model,
                "text": text,
                "steps": _step_count(history),
                "started": started,
                "finished": time.time(),
                "ok": True,
            }
            self.state = "idle"
            self._remember(self.result)
            await self.bus.publish("result", self.result)
        except asyncio.CancelledError:
            self.state = "idle"
            self.result = {
                "id": run_id,
                "task": task,
                "model": model,
                "text": "Stopped by operator.",
                "cancelled": True,
                "started": started,
                "finished": time.time(),
                "ok": False,
            }
            self._remember(self.result)
            await self.bus.publish("result", self.result)
            raise
        except Exception as e:
            self.state = "idle"
            self.error = f"{type(e).__name__}: {e}"
            self.result = {
                "id": run_id,
                "task": task,
                "model": model,
                "text": self.error,
                "started": started,
                "finished": time.time(),
                "ok": False,
            }
            self._remember(self.result)
            await self.bus.publish("error", {"id": run_id, "text": self.error})
        finally:
            logger.removeHandler(handler)
            self.current = None
            self._task = None
            await self._publish_state()

    async def _emit_log(self, level: str, text: str) -> None:
        await self.bus.publish("log", {"level": level, "text": text})

    def _remember(self, entry: dict[str, Any]) -> None:
        self.runs.appendleft(entry)

    async def stop_run(self) -> dict[str, Any]:
        if self.state != "running" or self._task is None:
            return {"stopped": False}
        self.state = "stopping"
        await self._publish_state()
        task = self._task
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError, Exception):
            await task
        return {"stopped": True}

    # ---------- shutdown ----------

    async def shutdown(self) -> None:
        if self._task is not None and not self._task.done():
            await self.stop_run()
        await self.stop_browser()


def _final_text(history: Any) -> str:
    try:
        text = history.final_result()
    except Exception:
        text = None
    if text is None:
        return ""
    if isinstance(text, str):
        return text
    return str(text)


def _step_count(history: Any) -> int:
    for attr in ("number_of_steps",):
        value = getattr(history, attr, None)
        if callable(value):
            with contextlib.suppress(Exception):
                return int(value())
        if isinstance(value, int):
            return value
    for attr in ("history", "steps"):
        seq = getattr(history, attr, None)
        if callable(seq):
            with contextlib.suppress(Exception):
                seq = seq()
        if isinstance(seq, (list, tuple)):
            return len(seq)
    return 0
