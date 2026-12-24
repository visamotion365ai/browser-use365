"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { ChatThread } from "@/components/ChatThread";
import { Composer } from "@/components/Composer";
import { FilesPanel } from "@/components/FilesPanel";
import { SectionView } from "@/components/SectionView";
import { SessionHeader } from "@/components/SessionHeader";
import { Sidebar } from "@/components/Sidebar";
import { runAgent } from "@/lib/agent";
import { API_KEY, SEED_SESSIONS, USER } from "@/lib/data";
import type { AgentStep, NavKey, Reasoning, Session } from "@/lib/types";

const BASE_TITLES: Record<Exclude<NavKey, "home">, string> = {
  agents: "Agents",
  browsers: "Browsers",
  history: "History",
  usage: "Usage",
  configuration: "Configuration",
  setup: "Agent Setup",
  docs: "Documentation",
};

interface Toast {
  id: number;
  text: string;
}

function sessionTitle(prompt: string): string {
  const flat = prompt.replace(/\s+/g, " ").trim();
  return flat.length > 52 ? `${flat.slice(0, 52).trimEnd()}…` : flat;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function Page() {
  const [sessions, setSessions] = useState<Session[]>(SEED_SESSIONS);
  const [activeId, setActiveId] = useState<string | null>(SEED_SESSIONS[0]?.id ?? null);
  const [activeNav, setActiveNav] = useState<NavKey>("home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState("gpt-5.6-luna");
  const [reasoning, setReasoning] = useState<Reasoning>("High");
  const [working, setWorking] = useState(false);
  const [workingSince, setWorkingSince] = useState<number | null>(null);
  const [workingSteps, setWorkingSteps] = useState<AgentStep[]>([]);
  const [showCredits, setShowCredits] = useState(true);
  const [toast, setToast] = useState<Toast | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeSession = sessions.find((session) => session.id === activeId) ?? null;

  useEffect(() => {
    if (window.matchMedia("(min-width: 768px)").matches) setFilesOpen(true);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      abortRef.current?.abort();
    };
  }, []);

  const pushToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    if (activeNav !== "home") return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeNav, activeId, activeSession?.steps.length, working]);

  const updateSession = useCallback((id: string, update: (session: Session) => Session) => {
    setSessions((list) => list.map((session) => (session.id === id ? update(session) : session)));
  }, []);

  const startRun = useCallback(
    (raw: string) => {
      const prompt = raw.trim();
      if (!prompt || working) return;

      const id = `ses_${Math.random().toString(36).slice(2, 8)}`;
      const startedAt = Date.now();
      const runModel = model;
      const runReasoning = reasoning;

      const next: Session = {
        id,
        title: sessionTitle(prompt),
        prompt,
        createdAt: startedAt,
        updatedAt: startedAt,
        state: "working",
        steps: [],
        blocks: [],
        sources: [],
        files: [],
        model: runModel,
        reasoning: runReasoning,
      };

      setSessions((list) => [next, ...list]);
      setActiveId(id);
      setActiveNav("home");
      setDraft("");
      setWorking(true);
      setWorkingSince(startedAt);
      setWorkingSteps([]);

      const controller = new AbortController();
      abortRef.current = controller;

      const onStep = (step: AgentStep) => {
        setWorkingSteps((list) => {
          const exists = list.some((item) => item.id === step.id);
          return exists ? list.map((item) => (item.id === step.id ? step : item)) : [...list, step];
        });
        updateSession(id, (session) => {
          const exists = session.steps.some((item) => item.id === step.id);
          return {
            ...session,
            steps: exists ? session.steps.map((item) => (item.id === step.id ? step : item)) : [...session.steps, step],
          };
        });
      };

      const settle = () => {
        setWorking(false);
        setWorkingSteps([]);
        setWorkingSince(null);
        abortRef.current = null;
      };

      runAgent({
        prompt,
        model: runModel,
        reasoning: runReasoning,
        onStep,
        onOutput: (output) => {
          const finishedAt = Date.now();
          updateSession(id, (session) => ({
            ...session,
            state: output.ok ? "done" : "error",
            steps: session.steps.map((step) =>
              step.status === "active" ? { ...step, status: output.ok ? "done" : "error", ts: step.ts ?? finishedAt } : step,
            ),
            blocks: output.blocks,
            sources: output.sources,
            files: output.files,
            durationSec: output.durationSec,
            updatedAt: finishedAt,
          }));
          settle();
        },
        signal: controller.signal,
      }).catch((error: unknown) => {
        const finishedAt = Date.now();
        const stopped = isAbort(error);
        updateSession(id, (session) => ({
          ...session,
          state: "error",
          steps: session.steps.map((step) => (step.status === "active" ? { ...step, status: "error", ts: finishedAt } : step)),
          blocks: [
            stopped
              ? { label: "Stopped:", text: "the run was stopped before it finished. Start it again from the composer." }
              : { label: "Run failed:", text: error instanceof Error ? error.message : String(error) },
          ],
          durationSec: (finishedAt - startedAt) / 1000,
          updatedAt: finishedAt,
        }));
        settle();
      });
    },
    [model, reasoning, updateSession, working],
  );

  const stopRun = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const selectSession = useCallback((id: string) => {
    setActiveId(id);
    setActiveNav("home");
  }, []);

  const newSession = useCallback(() => {
    setActiveId(null);
    setActiveNav("home");
    setDraft("");
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  const copyKey = useCallback(() => {
    navigator.clipboard
      .writeText(API_KEY)
      .then(() => pushToast("API key copied to clipboard"), () => pushToast("Clipboard is blocked in this browser"));
  }, [pushToast]);

  const share = useCallback(() => {
    const title = activeSession?.title ?? "NSpace Browser Agent";
    const url = activeSession
      ? `${window.location.origin}/?session=${encodeURIComponent(activeSession.id)}`
      : window.location.href;
    if (typeof navigator.share === "function") {
      navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    navigator.clipboard
      .writeText(url)
      .then(() => pushToast("Session link copied"), () => pushToast("Clipboard is blocked in this browser"));
  }, [activeSession, pushToast]);

  const profileAction = useCallback(
    (label: string) => {
      pushToast(`${label} is not connected to a backend in this build`);
    },
    [pushToast],
  );

  const files = activeSession?.files ?? [];
  const headerTitle = activeNav === "home" ? (activeSession?.title ?? "New task") : BASE_TITLES[activeNav];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("session");
    if (!wanted) return;
    if (SEED_SESSIONS.some((session) => session.id === wanted)) setActiveId(wanted);
  }, []);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-gray-900">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeNav={activeNav}
        onNav={setActiveNav}
        sessions={sessions}
        activeSessionId={activeId}
        onSelectSession={selectSession}
        onNewSession={newSession}
        onCopyKey={copyKey}
        onProfileAction={profileAction}
        userName={USER.name}
        userEmail={USER.email}
        userInitials={USER.initials}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <SessionHeader
          title={headerTitle}
          filesOpen={filesOpen}
          filesCount={files.length}
          onToggleFiles={() => setFilesOpen((value) => !value)}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
          onShare={share}
          onHelp={() => setActiveNav("docs")}
        />

        {activeNav === "home" ? (
          <>
            <div ref={scrollRef} className="scroll-slim flex-1 overflow-y-auto">
              <ChatThread
                session={activeSession}
                working={working}
                workingSince={workingSince}
                workingSteps={workingSteps}
                onSuggestion={startRun}
              />
            </div>
            <div className="shrink-0 border-t border-line/70 bg-canvas/90 pb-safe backdrop-blur-md">
              <Composer
                draft={draft}
                onDraftChange={setDraft}
                onSend={() => startRun(draft)}
                onStop={stopRun}
                working={working}
                model={model}
                onModel={setModel}
                reasoning={reasoning}
                onReasoning={setReasoning}
                showCreditsBanner={showCredits}
                onAddCredits={() => {
                  setShowCredits(false);
                  pushToast("Billing portal is not connected in this build");
                }}
                onDismissCredits={() => setShowCredits(false)}
              />
            </div>
          </>
        ) : (
          <div className="scroll-slim flex-1 overflow-y-auto pb-safe">
            <SectionView
              section={activeNav}
              sessions={sessions}
              onSelectSession={selectSession}
              onCopyKey={copyKey}
            />
          </div>
        )}
      </main>

      <FilesPanel open={filesOpen} files={files} onClose={() => setFilesOpen(false)} />

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-gray-900/92 px-4 py-2.5 text-[12.5px] font-medium text-white shadow-float backdrop-blur-md"
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
