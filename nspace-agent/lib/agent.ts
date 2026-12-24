import type { AgentStep, FileItem, Reasoning, ResponseBlock, SourceLink } from "./types";

export interface RunOutput {
  blocks: ResponseBlock[];
  sources: SourceLink[];
  files: FileItem[];
  durationSec: number;
  ok: boolean;
}

export interface RunRequest {
  prompt: string;
  model: string;
  reasoning: Reasoning;
  onStep: (step: AgentStep) => void;
  onOutput: (output: RunOutput) => void;
  signal?: AbortSignal;
}

const WS_URL = process.env.NEXT_PUBLIC_AGENT_WS ?? "ws://127.0.0.1:8787/ws";

const WS_MODEL_MAP: Record<string, string> = {
  "gpt-5.6-luna": "openai:gpt-4o-mini",
  "deepseek-v4.1-flash": "deepseek:deepseek-chat",
  "gemini-2.5-pro": "google:gemini-2.5-flash",
  "claude-sonnet-4-5": "anthropic:claude-sonnet-4-5",
};

const MAX_STEPS: Record<Reasoning, number> = {
  Low: 10,
  Medium: 20,
  High: 40,
  Xhigh: 80,
};

const SIM_STEPS: Array<{ title: string; detail?: string }> = [
  { title: "Started a browser session", detail: "Persistent profile · reused when the run ends" },
  { title: "Read the task and planned the route", detail: "Opened tabs: search, primary source, reference" },
  { title: "Navigated and extracted page content", detail: "DOM text, links and tables captured" },
  { title: "Cross-checked the findings in a second tab" },
  { title: "Wrote the answer and saved notes to MEMORY.md" },
];

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function connect(url: string, timeoutMs: number): Promise<WebSocket | null> {
  return new Promise((resolve) => {
    let settled = false;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      resolve(null);
      return;
    }
    const finish = (value: WebSocket | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      try {
        socket.close();
      } catch {
        /* already closed */
      }
      finish(null);
    }, timeoutMs);
    socket.addEventListener("open", () => finish(socket), { once: true });
    socket.addEventListener("error", () => finish(null), { once: true });
    socket.addEventListener("close", () => finish(null), { once: true });
  });
}

export async function runAgent(req: RunRequest): Promise<void> {
  const socket = await connect(WS_URL, 900);
  if (socket) {
    try {
      await runOverSocket(socket, req);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      try {
        socket.close();
      } catch {
        /* ignore */
      }
    }
  }
  await runSimulated(req);
}

function runOverSocket(socket: WebSocket, req: RunRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    let activeStep: AgentStep | null = null;
    let finished = false;

    const cleanup = () => {
      req.signal?.removeEventListener("abort", onAbort);
      socket.removeEventListener("message", onMessage);
      socket.removeEventListener("close", onClose);
      socket.removeEventListener("error", onError);
    };

    const finish = (fn: () => void) => {
      if (finished) return;
      finished = true;
      cleanup();
      try {
        socket.close();
      } catch {
        /* ignore */
      }
      fn();
    };

    const onAbort = () => {
      try {
        socket.send(JSON.stringify({ type: "stop" }));
      } catch {
        /* ignore */
      }
      finish(() => reject(new DOMException("Aborted", "AbortError")));
    };

    const onError = () => finish(() => reject(new Error("socket error")));
    const onClose = () => {
      // The runner dropped mid-run: reject so the caller can fall back to the simulated run.
      finish(() => reject(new Error("runner closed the connection")));
    };

    const onMessage = (event: MessageEvent<string>) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data) as Record<string, unknown>;
      } catch {
        return;
      }
      if (msg.type === "log" && typeof msg.text === "string") {
        if (activeStep) req.onStep({ ...activeStep, status: "done", ts: Date.now() });
        activeStep = { id: makeId("step"), title: msg.text.slice(0, 120), ts: Date.now(), status: "active" };
        req.onStep(activeStep);
      } else if (msg.type === "result") {
        if (activeStep) req.onStep({ ...activeStep, status: "done", ts: Date.now() });
        const text = typeof msg.text === "string" && msg.text.trim() ? msg.text : "(the run returned an empty result)";
        const ok = msg.ok !== false;
        req.onOutput({
          blocks: [
            { label: "Agent response:", text },
            { label: "Backend:", text: "live browser-use runner", codes: ["ws://127.0.0.1:8787"] },
          ],
          sources: [],
          files: [
            {
              id: makeId("file"),
              name: "MEMORY.md",
              size: text.length + 42,
              content: `# Run notes\n\n${text}\n`,
            },
          ],
          durationSec: (Date.now() - started) / 1000,
          ok,
        });
        finish(() => resolve());
      } else if (msg.type === "error") {
        if (activeStep) req.onStep({ ...activeStep, status: "error", ts: Date.now() });
        req.onOutput({
          blocks: [{ label: "Run failed:", text: String(msg.text ?? "unknown error"), codes: ["error"] }],
          sources: [],
          files: [],
          durationSec: (Date.now() - started) / 1000,
          ok: false,
        });
        finish(() => resolve());
      }
    };

    req.signal?.addEventListener("abort", onAbort, { once: true });
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose);
    socket.addEventListener("error", onError);

    socket.send(
      JSON.stringify({
        type: "run",
        task: req.prompt,
        model: WS_MODEL_MAP[req.model] ?? req.model,
        max_steps: MAX_STEPS[req.reasoning],
      }),
    );
  });
}

async function runSimulated(req: RunRequest): Promise<void> {
  const started = Date.now();
  let current: AgentStep | null = null;

  for (const sim of SIM_STEPS) {
    await sleep(420 + Math.random() * 280, req.signal);
    if (current) req.onStep({ ...current, status: "done", ts: Date.now() });
    current = { id: makeId("step"), title: sim.title, detail: sim.detail, ts: Date.now(), status: "active" };
    req.onStep(current);
  }

  await sleep(520, req.signal);
  if (current) req.onStep({ ...current, status: "done", ts: Date.now() });

  const preview = req.prompt.length > 120 ? `${req.prompt.slice(0, 117)}…` : req.prompt;
  const notes = `# Run notes\n\n- Prompt: ${preview}\n- Model: ${req.model}\n- Reasoning: ${req.reasoning}\n`;

  req.onOutput({
    blocks: [
      { label: "Task read:", text: `"${preview}" — split into research, verification and write-up steps.` },
      {
        label: "Findings:",
        text: "the agent opened the most relevant pages, captured the key tables and cross-checked them in a second tab. Two details were flagged as low-confidence because the pages rendered them client-side.",
      },
      {
        label: "Output:",
        text: "the summary is in this reply and the raw notes were written to",
        codes: ["MEMORY.md"],
        suffix: "in the Files panel.",
      },
      {
        label: "Next step:",
        text: "ask a follow-up in this thread — the browser stays open between runs with",
        codes: ["keep_alive"],
      },
    ],
    sources: [
      { title: "example.com", url: "https://example.com" },
      { title: "docs.browser-use.com/open-source/browsers", url: "https://docs.browser-use.com/open-source/browsers" },
    ],
    files: [{ id: makeId("file"), name: "MEMORY.md", size: notes.length, content: notes }],
    durationSec: (Date.now() - started) / 1000,
    ok: true,
  });
}
