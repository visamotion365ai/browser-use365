# NSpace Browser Agent

Next.js 15 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS + Framer Motion
dashboard for the browser-use agent. Three-column layout: sidebar, chat thread, files panel.
Installable as a PWA (manifest, icons, service worker in production builds).

## Run

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm run start
npm run typecheck    # tsc --noEmit
```

## Layout

```
app/
  layout.tsx         metadata, viewport, theme colour, PWA registration
  page.tsx           workspace state: sessions, run lifecycle, toasts
  manifest.ts        web app manifest route
  icon.svg           favicon
  globals.css        Tailwind layers + glass/card/scroll utilities
components/
  Sidebar.tsx        nav, recent sessions, quick access, profile menu (drawer on mobile)
  SessionHeader.tsx  thread title, help/share, files toggle
  ChatThread.tsx     prompt card, "Worked for ..." step accordion, response blocks, sources
  Composer.tsx       auto-growing textarea, attachments, model + reasoning pickers, credits banner
  FilesPanel.tsx     files written by the run, download single / all (drawer on mobile)
  SectionView.tsx    Agents, Browsers, History, Usage, Configuration, Setup, Docs
  PwaRegister.tsx    registers public/sw.js in production builds
lib/
  types.ts           Session, AgentStep, ResponseBlock, FileItem, ...
  data.ts            seed sessions, models, reasoning levels, cost estimate, formatters
  agent.ts           runAgent(): WebSocket to the runner, simulated fallback
  cn.ts, useIsMobile.ts
scripts/make_icons.py  generates public/icons (stdlib only, no dependencies)
```

## Runner

`lib/agent.ts` connects to `NEXT_PUBLIC_AGENT_WS` (default `ws://127.0.0.1:8787/ws`) and
speaks the runner protocol: send `{ type: "run", task, model, max_steps }`, receive
`{ type: "log", text }`, `{ type: "result", text, ok }`, `{ type: "error", text }`.
Send `{ type: "stop" }` to abort.

The runner lives in `../liquid-agent` (Python, FastAPI, browser-use 1.0):

```bash
cd ../liquid-agent
uv sync
uv run python -m server.main      # expects OPENAI_API_KEY (or the matching provider key) in .env
```

With no runner reachable, runs fall back to a simulated five-step agent so the UI
stays testable.
