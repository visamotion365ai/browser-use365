"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, CircleDot, Clock3, Globe2, Loader2, Sparkles, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDuration, formatTime } from "@/lib/data";
import type { AgentStep, ResponseBlock, Session } from "@/lib/types";

interface ChatThreadProps {
  session: Session | null;
  working: boolean;
  workingSince: number | null;
  workingSteps: AgentStep[];
  onSuggestion: (text: string) => void;
}

const SUGGESTIONS = [
  "Open news.ycombinator.com and summarize the top 3 stories",
  "Check my landing page copy and list the 3 weakest lines",
  "Find the contact email on 5 visa agency sites and put them in a table",
];

export function ChatThread({ session, working, workingSince, workingSteps, onSuggestion }: ChatThreadProps) {
  if (!session && !working) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-card ring-1 ring-line">
          <Sparkles className="h-6 w-6 text-primary" strokeWidth={1.8} />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-balance text-xl font-semibold tracking-tight text-gray-900">Give the agent a task</h2>
          <p className="text-balance text-sm leading-6 text-gray-500">
            It drives a real browser, works through the page step by step, and writes what it found back here.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2">
          {SUGGESTIONS.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => onSuggestion(text)}
              className="focus-ring rounded-2xl border border-line bg-white px-4 py-3 text-left text-[13.5px] font-medium text-gray-600 shadow-card transition-all duration-300 ease-spring hover:-translate-y-px hover:border-primary/25 hover:text-gray-900 active:scale-[0.99]"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
      {session && (
        <>
          {/* User task prompt card */}
          <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl bg-[#F3F4F6] px-5 py-4"
          >
            {session.badge && (
              <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-gray-500">
                <Globe2 className="h-3 w-3" strokeWidth={2.2} />
                {session.badge}
              </span>
            )}
            <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-gray-800">{session.prompt}</p>
            <div className="mt-3 flex items-center gap-2 text-[11.5px] font-medium text-gray-400">
              <Clock3 className="h-3.5 w-3.5" />
              <span>{formatTime(session.createdAt)}</span>
              <span aria-hidden>·</span>
              <span className="font-mono">{session.id}</span>
            </div>
          </motion.div>

          {/* Status accordion */}
          {(session.steps.length > 0 || session.state === "working") && (
            <StatusAccordion
              steps={session.steps}
              working={session.state === "working"}
              workingSince={session.state === "working" ? session.updatedAt : null}
              durationSec={session.durationSec ?? 0}
              failed={session.state === "error"}
            />
          )}
        </>
      )}

      {working && !session && (
        <StatusAccordion
          steps={workingSteps}
          working
          workingSince={workingSince}
          durationSec={0}
          failed={false}
          live
        />
      )}

      {session && session.blocks.length > 0 && <ResponseBlocks blocks={session.blocks} />}

      {session && session.sources.length > 0 && (
        <div>
          <p className="mb-2 text-[12px] font-semibold text-gray-500">Sources:</p>
          <ul className="flex flex-col gap-1.5">
            {session.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-[13.5px] font-medium text-[#2563EB] underline-offset-2 transition-colors hover:underline"
                >
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatusAccordion({
  steps,
  working,
  workingSince,
  durationSec,
  failed,
  live = false,
}: {
  steps: AgentStep[];
  working: boolean;
  workingSince: number | null;
  durationSec: number;
  failed: boolean;
  live?: boolean;
}) {
  const [open, setOpen] = useState(working || live);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!working || !workingSince) return;
    const tick = () => setElapsed((Date.now() - workingSince) / 1000);
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [working, workingSince]);

  useEffect(() => {
    if (live) setOpen(true);
  }, [live]);

  const total = working ? elapsed : durationSec;
  const label = working
    ? `Working… ${total >= 1 ? formatDuration(total) : ""}`.trim()
    : failed
      ? `Stopped after ${formatDuration(total)}`
      : `Worked for ${formatDuration(total)}`;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="focus-ring flex w-full items-center gap-2.5 px-4 py-3 text-left"
      >
        {working ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" strokeWidth={2.2} />
        ) : failed ? (
          <TriangleAlert className="h-4 w-4 text-danger" strokeWidth={2.1} />
        ) : (
          <Check className="h-4 w-4 text-success" strokeWidth={2.4} />
        )}
        <span className="flex-1 text-[13.5px] font-semibold text-gray-800">{label}</span>
        <span className="text-[11.5px] font-medium text-gray-400">{steps.length} steps</span>
        <ChevronDown className={cn("h-4 w-4 text-gray-400 transition-transform duration-300 ease-spring", open && "rotate-180")} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
            <ol className="relative space-y-0 border-t border-line/80 px-4 py-3">
              {steps.map((step, index) => (
                <li key={step.id} className="relative flex gap-3 pb-3 last:pb-0">
                  <span className="relative flex w-4 shrink-0 justify-center">
                    {index < steps.length - 1 && <span className="absolute left-1/2 top-4 h-full w-px -translate-x-1/2 bg-line" aria-hidden />}
                    {step.status === "active" ? (
                      <CircleDot className="relative z-10 mt-0.5 h-4 w-4 animate-pulse text-accent" strokeWidth={2.2} />
                    ) : step.status === "error" ? (
                      <span className="relative z-10 mt-1.5 h-2 w-2 rounded-full bg-danger" />
                    ) : (
                      <span className="relative z-10 mt-1.5 h-2 w-2 rounded-full bg-primary-400" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-5 text-gray-800">{step.title}</p>
                    {step.detail && <p className="mt-0.5 text-[12px] leading-5 text-gray-500">{step.detail}</p>}
                    {step.ts && <p className="mt-0.5 text-[11px] tabular-nums text-gray-400">{formatTime(step.ts)}</p>}
                  </div>
                </li>
              ))}
              {steps.length === 0 && <li className="py-1 text-[12.5px] text-gray-400">Warming up the browser…</li>}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ResponseBlocks({ blocks }: { blocks: ResponseBlock[] }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-3xl border border-line bg-white px-5 py-4 shadow-card"
    >
      <ul className="space-y-2.5">
        {blocks.map((block, index) => (
          <li key={index} className="flex gap-2.5">
            <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary-400" aria-hidden />
            <p className="text-[14px] leading-relaxed text-gray-700">
              {block.label && <strong className="font-semibold text-gray-900">{block.label} </strong>}
              {block.text}
              {block.codes?.map((code) => (
                <span key={code} className="ml-1.5 inline-flex">
                  <code className="code-chip">{code}</code>
                </span>
              ))}
              {block.suffix && <span> {block.suffix}</span>}
            </p>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}
