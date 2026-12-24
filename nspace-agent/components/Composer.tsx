"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Brain, ChevronDown, Check, Paperclip, Square, X, Zap } from "lucide-react";

import { cn } from "@/lib/cn";
import { MODELS, REASONING_LEVELS, estimateCost } from "@/lib/data";
import type { Reasoning } from "@/lib/types";

interface ComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  working: boolean;
  model: string;
  onModel: (id: string) => void;
  reasoning: Reasoning;
  onReasoning: (level: Reasoning) => void;
  showCreditsBanner: boolean;
  onAddCredits: () => void;
  onDismissCredits: () => void;
}

interface DropdownOption {
  id: string;
  label: string;
  hint?: string;
}

function Dropdown({
  icon,
  value,
  options,
  onSelect,
  align = "left",
  width = "w-56",
}: {
  icon: React.ReactNode;
  value: string;
  options: DropdownOption[];
  onSelect: (id: string) => void;
  align?: "left" | "right";
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const active = options.find((option) => option.id === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-gray-600 transition-colors duration-200 hover:bg-gray-100 hover:text-gray-900"
      >
        {icon}
        <span className="max-w-[130px] truncate">{active?.label ?? value}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-gray-400 transition-transform duration-300 ease-spring", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "absolute bottom-[calc(100%+8px)] z-30 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-float",
              width,
              align === "right" ? "right-0" : "left-0",
            )}
          >
            {options.map((option) => {
              const selected = option.id === value;
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelect(option.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "focus-ring flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors",
                      selected ? "bg-primary-50 text-primary-700" : "text-gray-700 hover:bg-gray-50",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint && <span className="block truncate text-[11px] font-normal text-gray-400">{option.hint}</span>}
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Composer({
  draft,
  onDraftChange,
  onSend,
  onStop,
  working,
  model,
  onModel,
  reasoning,
  onReasoning,
  showCreditsBanner,
  onAddCredits,
  onDismissCredits,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [attachments, setAttachments] = useState<string[]>([]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  const canSend = draft.trim().length > 0 && !working;
  const cost = estimateCost(model, reasoning);

  const submit = () => {
    if (!canSend) return;
    onSend();
    setAttachments([]);
  };

  return (
    <div className="px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="mx-auto w-full max-w-3xl space-y-2.5">
        <AnimatePresence>
          {showCreditsBanner && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5"
            >
              <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-amber-900">You&apos;re out of credits.</p>
              <button
                type="button"
                onClick={onAddCredits}
                className="focus-ring shrink-0 rounded-xl bg-[#F59E0B] px-3 py-1.5 text-[12.5px] font-semibold text-white shadow-sm transition-transform duration-300 ease-spring hover:brightness-105 active:scale-95"
              >
                Add credits
              </button>
              <button type="button" onClick={onDismissCredits} aria-label="Dismiss" className="icon-btn h-7 w-7 shrink-0 text-amber-800/60 hover:bg-amber-100 hover:text-amber-900">
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          layout
          className="rounded-4xl border border-line bg-white shadow-composer transition-shadow duration-300 focus-within:border-primary/25 focus-within:shadow-float"
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-4 pt-3">
              {attachments.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-gray-50 px-2 py-1 text-[11.5px] font-medium text-gray-600"
                >
                  <Paperclip className="h-3 w-3" />
                  {name}
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => setAttachments((list) => list.filter((item) => item !== name))}
                    className="text-gray-400 hover:text-gray-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder="Message the agent..."
            className="scroll-slim block max-h-[180px] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[14.5px] leading-relaxed text-gray-800 outline-none placeholder:text-gray-400"
          />

          <div className="flex items-center gap-1 px-3 pb-3 pt-1.5">
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []).map((file) => file.name);
                if (files.length) setAttachments((list) => Array.from(new Set([...list, ...files])));
                event.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="icon-btn"
              aria-label="Attach files"
              title="Attach files"
            >
              <Paperclip className="h-[17px] w-[17px]" strokeWidth={1.9} />
            </button>

            <Dropdown
              icon={<Zap className="h-3.5 w-3.5 text-primary" strokeWidth={2.2} />}
              value={model}
              options={MODELS.map((option) => ({ id: option.id, label: option.label, hint: option.provider }))}
              onSelect={onModel}
              width="w-60"
            />

            <Dropdown
              icon={<Brain className="h-3.5 w-3.5 text-gray-400" strokeWidth={2} />}
              value={reasoning}
              options={REASONING_LEVELS.map((level) => ({ id: level, label: `${level} reasoning` }))}
              onSelect={(id) => onReasoning(id as Reasoning)}
              width="w-48"
            />

            <span className="ml-auto hidden items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium tabular-nums text-gray-500 sm:inline-flex">
              <Zap className="h-3.5 w-3.5 text-accent" strokeWidth={2.2} />
              ${cost.toFixed(2)}
            </span>

            {working ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop the run"
                title="Stop the run"
                className="focus-ring ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-900 text-white shadow-sm transition-all duration-300 ease-spring hover:bg-gray-700 active:scale-95 sm:ml-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!canSend}
                aria-label="Send"
                title="Send"
                className={cn(
                  "focus-ring ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 ease-spring active:scale-95 sm:ml-0",
                  canSend
                    ? "bg-primary text-white shadow-[0_6px_16px_rgba(7,94,84,0.32)] hover:brightness-110"
                    : "cursor-not-allowed bg-gray-200 text-gray-400",
                )}
              >
                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
              </button>
            )}
          </div>
        </motion.div>

        <p className="text-center text-[11px] font-medium text-gray-400">
          The agent acts in a real browser. Check important results before you act on them.
        </p>
      </div>
    </div>
  );
}
