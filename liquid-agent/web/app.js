// Liquid Agent — PWA client for the browser-use runner.

const $ = (id) => document.getElementById(id);

const ui = {
  task: $("task"),
  model: $("model"),
  steps: $("steps"),
  run: $("runBtn"),
  stop: $("stopBtn"),
  statePill: $("statePill"),
  stateText: $("stateText"),
  browserPill: $("browserPill"),
  browserText: $("browserText"),
  install: $("installBtn"),
  frame: $("frame"),
  stage: $("stage"),
  frameMeta: $("frameMeta"),
  log: $("log"),
  logMeta: $("logMeta"),
  result: $("resultText"),
  facts: $("facts"),
  copy: $("copyBtn"),
  chips: $("chips"),
};

let socket = null;
let backoff = 600;
let state = "idle";
let browserState = "down";
let events = 0;
let frames = 0;
let installPrompt = null;

/* ---------- helpers ---------- */

const clock = (ts) =>
  new Date((ts || Date.now() / 1000) * 1000).toLocaleTimeString([], { hour12: false });

function setPill(el, textEl, text, tone) {
  textEl.textContent = text;
  if (tone) el.dataset.tone = tone;
  else delete el.dataset.tone;
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  return `${m}m ${Math.round(seconds % 60)}s`;
}

/* ---------- log ---------- */

function addLog(text, level = "info", ts) {
  const li = document.createElement("li");
  li.dataset.level = level;
  const time = document.createElement("time");
  time.textContent = clock(ts);
  const p = document.createElement("p");
  p.textContent = text;
  li.append(time, p);
  ui.log.append(li);
  while (ui.log.children.length > 250) ui.log.firstElementChild.remove();
  ui.log.scrollTop = ui.log.scrollHeight;
  events += 1;
  ui.logMeta.textContent = `${events} event${events === 1 ? "" : "s"}`;
}

function clearLog() {
  ui.log.replaceChildren();
  events = 0;
  ui.logMeta.textContent = "0 events";
}

/* ---------- rendering ---------- */

function renderState(payload) {
  state = payload.state || state;
  browserState = payload.browser || browserState;

  const running = state === "running" || state === "stopping";
  ui.run.disabled = running;
  ui.stop.disabled = !running;

  const labels = { idle: "idle", running: "running", stopping: "stopping" };
  setPill(ui.statePill, ui.stateText, labels[state] || state, running ? "busy" : "ok");
  setPill(ui.browserPill, ui.browserText, browserState === "ready" ? "browser ready" : "browser down", browserState === "ready" ? "ok" : "warn");

  if (Array.isArray(payload.models) && payload.models.length) {
    const current = ui.model.value || payload.model;
    const known = [...new Set([...payload.models, payload.model].filter(Boolean))];
    ui.model.replaceChildren(
      ...known.map((m) => {
        const o = document.createElement("option");
        o.value = m;
        o.textContent = m;
        return o;
      }),
    );
    if (current && known.includes(current)) ui.model.value = current;
    else if (payload.model) ui.model.value = payload.model;
  }

  if (!ui.steps.value && payload.max_steps) ui.steps.value = payload.max_steps;

  if (payload.result) renderResult(payload.result);
}

function renderResult(result) {
  ui.result.textContent = result.text || (result.ok ? "(empty result)" : "(no result)");
  const facts = [
    ["Model", result.model || "—"],
    ["Task", result.task || "—"],
    ["Steps", result.steps != null ? String(result.steps) : "—"],
    ["Duration", result.finished && result.started ? formatDuration(result.finished - result.started) : "—"],
    ["Status", result.cancelled ? "stopped" : result.ok ? "done" : "failed"],
  ];
  ui.facts.replaceChildren(
    ...facts.map(([k, v]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      div.append(dt, dd);
      return div;
    }),
  );
}

function renderFrame(jpeg, n) {
  ui.frame.src = `data:image/jpeg;base64,${jpeg}`;
  ui.stage.classList.add("has-frame");
  frames = n || frames + 1;
  ui.frameMeta.textContent = `frame ${frames}`;
}

/* ---------- websocket ---------- */

function connect() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  socket = new WebSocket(`${proto}://${location.host}/ws`);

  socket.addEventListener("open", () => {
    backoff = 600;
    setPill(ui.statePill, ui.stateText, state, "busy");
  });

  socket.addEventListener("message", (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    handle(msg);
  });

  socket.addEventListener("close", () => {
    setPill(ui.statePill, ui.stateText, "reconnecting", "warn");
    setTimeout(connect, backoff);
    backoff = Math.min(backoff * 1.7, 8000);
  });

  socket.addEventListener("error", () => socket.close());
}

function send(payload) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    addLog("Socket not connected yet.", "warning");
    return false;
  }
  socket.send(JSON.stringify(payload));
  return true;
}

function handle(msg) {
  switch (msg.type) {
    case "state":
      renderState(msg);
      break;
    case "run":
      clearLog();
      frames = 0;
      addLog(`run ${msg.id} started · ${msg.model}`, "step", msg.ts);
      addLog(`task: ${msg.task}`, "info", msg.ts);
      renderState({ ...msg, state: "running" });
      break;
    case "log":
      addLog(msg.text, msg.level === "info" ? "info" : msg.level, msg.ts);
      break;
    case "result":
      addLog(
        msg.cancelled ? "run stopped" : msg.ok ? `run finished in ${formatDuration(msg.finished - msg.started)}` : "run failed",
        msg.ok ? "step" : "warning",
        msg.ts,
      );
      renderResult(msg);
      break;
    case "error":
      addLog(msg.text, "error", msg.ts);
      break;
    case "frame":
      renderFrame(msg.jpeg, msg.n);
      break;
    case "browser":
      browserState = msg.browser;
      renderState({ state, browser: browserState });
      addLog(`browser ${msg.browser}`, "info", msg.ts);
      break;
    default:
      break;
  }
}

/* ---------- actions ---------- */

ui.run.addEventListener("click", () => {
  const task = ui.task.value.trim();
  if (!task) {
    ui.task.focus();
    return;
  }
  const maxSteps = Number.parseInt(ui.steps.value, 10);
  send({ type: "run", task, model: ui.model.value, max_steps: Number.isFinite(maxSteps) ? maxSteps : undefined });
});

ui.stop.addEventListener("click", () => send({ type: "stop" }));

ui.task.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") ui.run.click();
});

ui.chips.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  ui.task.value = chip.dataset.task || "";
  ui.task.focus();
});

ui.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(ui.result.textContent || "");
    ui.copy.textContent = "Copied";
    setTimeout(() => (ui.copy.textContent = "Copy"), 1400);
  } catch {
    addLog("Clipboard is not available here.", "warning");
  }
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  ui.install.hidden = false;
});

ui.install.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => null);
  installPrompt = null;
  ui.install.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  ui.install.hidden = true;
});

/* ---------- boot ---------- */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("sw failed", err));
  });
}

renderState({ state: "idle", browser: "down" });
connect();
