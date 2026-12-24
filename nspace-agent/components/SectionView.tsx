"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Check, Copy, ExternalLink, Globe, Play, ShieldCheck, Terminal } from "lucide-react";

import { cn } from "@/lib/cn";
import { API_KEY, MODELS, estimateCost, formatDuration, formatTime } from "@/lib/data";
import type { NavKey, Session } from "@/lib/types";

interface SectionViewProps {
  section: Exclude<NavKey, "home">;
  sessions: Session[];
  onSelectSession: (id: string) => void;
  onCopyKey: () => void;
}

const SECTION_TITLES: Record<Exclude<NavKey, "home">, string> = {
  agents: "Agents",
  browsers: "Browsers",
  history: "History",
  usage: "Usage",
  configuration: "Configuration",
  setup: "Agent Setup",
  docs: "Documentation",
};

const SETUP_SNIPPET = `# 1. start the runner (Python, browser-use 1.0)
cd liquid-agent && uv sync && uv run python -m server.main

# 2. point this UI at it and run
echo NEXT_PUBLIC_AGENT_WS=ws://127.0.0.1:8787/ws > .env.local
npm run dev`;

export function SectionView({ section, sessions, onSelectSession, onCopyKey }: SectionViewProps) {
  const [headless, setHeadless] = useState(false);
  const [keepAlive, setKeepAlive] = useState(true);
  const [telemetry, setTelemetry] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied((value) => (value === label ? null : value)), 1500);
    } catch {
      setCopied(null);
    }
  };

  const done = sessions.filter((session) => session.state === "done");
  const totalSeconds = done.reduce((sum, session) => sum + (session.durationSec ?? 0), 0);
  const totalFiles = done.reduce((sum, session) => sum + session.files.length, 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
        <h2 className="mb-5 text-[22px] font-semibold tracking-tight text-gray-900">{SECTION_TITLES[section]}</h2>

        {section === "history" && (
          <ul className="flex flex-col gap-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <button
                  type="button"
                  onClick={() => onSelectSession(session.id)}
                  className="focus-ring flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left shadow-card transition-all duration-300 ease-spring hover:-translate-y-px hover:border-primary/25"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-gray-800">{session.title}</span>
                    <span className="mt-0.5 block text-[11.5px] text-gray-400">
                      {formatTime(session.updatedAt)} · {session.model} · {formatDuration(session.durationSec ?? 0)}
                    </span>
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold", session.state === "done" ? "bg-primary-50 text-primary-700" : "bg-amber-50 text-amber-700")}>
                    {session.state === "done" ? "done" : session.state}
                  </span>
                  <Play className="h-3.5 w-3.5 text-gray-300" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {section === "usage" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Runs", String(done.length)],
                ["Browser time", formatDuration(totalSeconds)],
                ["Files written", String(totalFiles)],
                ["Credits left", "$15.00"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-line bg-white px-4 py-3 shadow-card">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-gray-400">{label}</p>
                  <p className="mt-1 text-[20px] font-semibold tabular-nums tracking-tight text-gray-900">{value}</p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-line bg-white px-4 py-4 shadow-card">
              <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-gray-400">Estimated cost by model</p>
              <ul className="space-y-2.5">
                {MODELS.map((model) => {
                  const width = Math.min(100, Math.round((model.costHint / 0.04) * 100));
                  return (
                    <li key={model.id} className="flex items-center gap-3">
                      <span className="w-40 shrink-0 truncate text-[12.5px] font-medium text-gray-600">{model.label}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                        <span className="block h-full rounded-full bg-gradient-to-r from-primary to-primary-400" style={{ width: `${width}%` }} />
                      </span>
                      <span className="w-12 text-right text-[12px] tabular-nums text-gray-500">${estimateCost(model.id, "Medium").toFixed(2)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {section === "agents" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {MODELS.map((model) => (
              <div key={model.id} className="rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-gray-900">{model.label}</p>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10.5px] font-semibold text-gray-500">{model.provider}</span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-5 text-gray-500">
                  Reasoning models that plan, click and verify inside the browser. Estimated ${model.costHint.toFixed(2)} per medium run.
                </p>
              </div>
            ))}
          </div>
        )}

        {section === "browsers" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-primary/20 bg-primary-50/40 px-4 py-3.5 shadow-card">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                <p className="text-[14px] font-semibold text-gray-900">Local Chromium</p>
                <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-primary">default</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-5 text-gray-600">
                Persistent profile kept between runs, so logins and tabs survive. Runs inside the runner host.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-gray-400" />
                <p className="text-[14px] font-semibold text-gray-900">Browser Use Cloud</p>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-5 text-gray-500">
                Managed stealth browsers with residential proxies and CAPTCHA solving. Needs a Browser Use API key.
              </p>
            </div>
          </div>
        )}

        {section === "configuration" && (
          <div className="divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
            {[
              ["Headless browser", "Run Chromium without a visible window.", headless, setHeadless],
              ["Keep browser between runs", "Reuse one browser so logins and tabs persist.", keepAlive, setKeepAlive],
              ["Anonymous telemetry", "Share crash and usage counts with browser-use.", telemetry, setTelemetry],
            ].map(([label, hint, value, setter]) => (
              <div key={label as string} className="flex items-center gap-4 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-gray-800">{label as string}</p>
                  <p className="text-[12px] leading-5 text-gray-500">{hint as string}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={value as boolean}
                  aria-label={label as string}
                  onClick={() => (setter as (next: boolean) => void)(!(value as boolean))}
                  className={cn(
                    "focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300",
                    value ? "bg-primary" : "bg-gray-200",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-300 ease-spring",
                      value ? "left-[22px]" : "left-0.5",
                    )}
                  />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-gray-800">API key</p>
                <p className="truncate font-mono text-[12px] text-gray-500">{API_KEY.slice(0, 12)}••••••••••••••••</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCopyKey();
                  copy(API_KEY, "api-key");
                }}
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                {copied === "api-key" ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "api-key" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}

        {section === "setup" && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-line bg-[#0B1220] shadow-card">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-white/70">
                  <Terminal className="h-3.5 w-3.5" /> shell
                </span>
                <button
                  type="button"
                  onClick={() => copy(SETUP_SNIPPET, "snippet")}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {copied === "snippet" ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === "snippet" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="scroll-slim overflow-x-auto px-4 py-3.5 text-[12.5px] leading-6 text-emerald-200">{SETUP_SNIPPET}</pre>
            </div>
            <p className="text-[12.5px] leading-5 text-gray-500">
              Without a runner on <code className="code-chip">NEXT_PUBLIC_AGENT_WS</code>, runs fall back to a simulated agent so the
              thread stays testable.
            </p>
          </div>
        )}

        {section === "docs" && (
          <ul className="flex flex-col gap-2">
            {[
              ["browser-use docs — open source", "https://docs.browser-use.com/open-source/introduction"],
              ["Keep a browser between runs", "https://docs.browser-use.com/open-source/browsers#keep-a-browser-between-runs"],
              ["Agent API reference", "https://docs.browser-use.com/open-source/agent"],
              ["Migrating from 0.x to 1.0", "https://docs.browser-use.com/open-source/migrating"],
            ].map(([title, href]) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-[13.5px] font-medium text-gray-700 shadow-card transition-all duration-300 ease-spring hover:-translate-y-px hover:border-primary/25 hover:text-gray-900"
                >
                  <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.9} />
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-gray-300" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </motion.div>
    </div>
  );
}
