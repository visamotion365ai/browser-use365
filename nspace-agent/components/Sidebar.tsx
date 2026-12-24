"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Gauge,
  Globe,
  History,
  Home,
  KeyRound,
  Layers,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings2,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

import { formatTime } from "@/lib/data";
import { cn } from "@/lib/cn";
import type { NavKey, Session } from "@/lib/types";
import { useIsMobile } from "@/lib/useIsMobile";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeNav: NavKey;
  onNav: (key: NavKey) => void;
  sessions: Session[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onCopyKey: () => void;
  onProfileAction: (label: string) => void;
  userName: string;
  userEmail: string;
  userInitials: string;
}

interface NavItem {
  key: NavKey;
  label: string;
  icon: typeof Home;
  chevron?: boolean;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  { title: "Get started", items: [{ key: "home", label: "Home", icon: Home }] },
  {
    title: "Products",
    items: [
      { key: "agents", label: "Agents", icon: Bot },
      { key: "browsers", label: "Browsers", icon: Globe },
    ],
  },
  {
    title: "Manage",
    items: [
      { key: "history", label: "History", icon: History },
      { key: "usage", label: "Usage", icon: Gauge },
      { key: "configuration", label: "Configuration", icon: Settings2, chevron: true },
    ],
  },
];

const QUICK_ITEMS: NavItem[] = [
  { key: "setup", label: "Agent Setup", icon: Sparkles },
  { key: "docs", label: "Documentation", icon: BookOpen },
];

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  activeNav,
  onNav,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onCopyKey,
  onProfileAction,
  userName,
  userEmail,
  userInitials,
}: SidebarProps) {
  const isMobile = useIsMobile();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const narrow = collapsed && !isMobile;

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!profileRef.current) return;
      if (!profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    if (!isMobile) setProfileOpen(false);
  }, [isMobile]);

  const navButton = (item: NavItem) => {
    const Icon = item.icon;
    const active = activeNav === item.key;
    return (
      <button
        key={item.key}
        type="button"
        title={narrow ? item.label : undefined}
        onClick={() => {
          onNav(item.key);
          if (isMobile) onCloseMobile();
        }}
        className={cn(
          "focus-ring group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-all duration-300 ease-spring",
          active ? "bg-primary-50 text-primary-700 shadow-[inset_0_0_0_1px_rgba(7,94,84,0.12)]" : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900",
          narrow && "justify-center px-0",
        )}
      >
        <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-primary" : "text-gray-400 group-hover:text-gray-700")} strokeWidth={1.9} />
        {!narrow && <span className="flex-1 truncate text-left">{item.label}</span>}
        {!narrow && item.chevron && <ChevronRight className="h-4 w-4 text-gray-300" />}
      </button>
    );
  };

  return (
    <>
      <AnimatePresence>
        {isMobile && mobileOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-30 bg-gray-900/25 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{
          width: isMobile ? 282 : collapsed ? 76 : 260,
          x: isMobile && !mobileOpen ? -320 : 0,
        }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-line bg-white/90 backdrop-blur-xl md:relative md:z-auto md:bg-white/70 md:backdrop-blur-md",
          !isMobile && "md:h-dvh",
        )}
      >
        {/* Brand */}
        <div className={cn("flex h-16 items-center gap-3 border-b border-line/80 px-4", narrow && "justify-center px-2")}>
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary-500 to-primary-400 shadow-[0_6px_16px_rgba(7,94,84,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]">
            <Layers className="h-[18px] w-[18px] text-white" strokeWidth={2.1} />
          </div>
          {!narrow && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold tracking-tight text-gray-900">NSpace Agent</p>
              <p className="truncate text-[11px] font-medium text-gray-400">Browser AI workspace</p>
            </div>
          )}
          <button
            type="button"
            onClick={isMobile ? onCloseMobile : onToggleCollapsed}
            className="icon-btn shrink-0"
            aria-label={isMobile ? "Close sidebar" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isMobile ? "Close" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isMobile ? <X className="h-[18px] w-[18px]" /> : collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
        </div>

        {/* Scrollable nav */}
        <div className="scroll-slim flex-1 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="mb-5">
              {!narrow && (
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-gray-400">{group.title}</p>
              )}
              <div className="flex flex-col gap-0.5">{group.items.map(navButton)}</div>
            </div>
          ))}

          {/* Recent sessions */}
          <div className="mb-5">
            {!narrow && (
              <div className="mb-1.5 flex items-center justify-between pl-3 pr-1">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-gray-400">Recent sessions</p>
                <button
                  type="button"
                  onClick={() => {
                    onNewSession();
                    if (isMobile) onCloseMobile();
                  }}
                  aria-label="New session"
                  title="New session"
                  className="focus-ring inline-flex h-6 w-6 items-center justify-center rounded-lg text-gray-400 transition-colors duration-200 hover:bg-gray-100 hover:text-gray-800"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {sessions.map((session) => {
                const active = session.id === activeSessionId && activeNav === "home";
                return (
                  <button
                    key={session.id}
                    type="button"
                    title={session.title}
                    onClick={() => {
                      onSelectSession(session.id);
                      onNav("home");
                      if (isMobile) onCloseMobile();
                    }}
                    className={cn(
                      "focus-ring group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-all duration-300 ease-spring",
                      active ? "bg-white text-gray-900 shadow-card ring-1 ring-line" : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900",
                      narrow && "justify-center px-0",
                    )}
                  >
                    {narrow ? (
                      <span className={cn("h-2 w-2 rounded-full", session.state === "working" ? "bg-accent" : "bg-primary-300")} />
                    ) : (
                      <>
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            session.state === "working" ? "animate-pulse bg-accent" : "bg-primary-300",
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium leading-5">{session.title}</span>
                          <span className="block truncate text-[11px] leading-4 text-gray-400">
                            {active ? "Open now" : formatTime(session.updatedAt)}
                          </span>
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick access */}
          <div>
            {!narrow && (
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-gray-400">Quick Access</p>
            )}
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                title={narrow ? "API Key" : undefined}
                onClick={onCopyKey}
                className={cn(
                  "focus-ring group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium text-gray-600 transition-all duration-300 ease-spring hover:bg-gray-100/80 hover:text-gray-900",
                  narrow && "justify-center px-0",
                )}
              >
                <KeyRound className="h-[18px] w-[18px] shrink-0 text-gray-400 group-hover:text-gray-700" strokeWidth={1.9} />
                {!narrow && (
                  <>
                    <span className="flex-1 truncate text-left">API Key</span>
                    <Copy className="h-3.5 w-3.5 text-gray-300 group-hover:text-gray-500" />
                  </>
                )}
              </button>
              {QUICK_ITEMS.map(navButton)}
            </div>
          </div>
        </div>

        {/* Profile */}
        <div ref={profileRef} className="relative border-t border-line/80 p-3">
          <AnimatePresence>
            {profileOpen && !narrow && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="absolute bottom-[calc(100%-4px)] left-3 right-3 z-50 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-float"
              >
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onProfileAction("Account settings");
                  }}
                  className="focus-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-gray-700 hover:bg-gray-50"
                >
                  <UserRound className="h-4 w-4 text-gray-400" /> Account settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onProfileAction("Billing & credits");
                  }}
                  className="focus-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-gray-700 hover:bg-gray-50"
                >
                  <CreditCard className="h-4 w-4 text-gray-400" /> Billing &amp; credits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onProfileAction("Sign out");
                  }}
                  className="focus-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-danger hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            className={cn(
              "focus-ring flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-200 hover:bg-gray-100/80",
              narrow && "justify-center px-0",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-600 text-[12px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
              {userInitials}
            </span>
            {!narrow && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-gray-900">{userName}</span>
                  <span className="block truncate text-[11px] text-gray-400">{userEmail}</span>
                </span>
                <ChevronDown
                  className={cn("h-4 w-4 shrink-0 text-gray-400 transition-transform duration-300 ease-spring", profileOpen && "rotate-180")}
                />
              </>
            )}
          </button>
        </div>
      </motion.aside>
    </>
  );
}
