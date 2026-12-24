"use client";

import { CircleHelp, FolderOpen, Menu, Share2 } from "lucide-react";

import { cn } from "@/lib/cn";

interface SessionHeaderProps {
  title: string;
  filesOpen: boolean;
  filesCount: number;
  onToggleFiles: () => void;
  onOpenSidebar: () => void;
  onShare: () => void;
  onHelp: () => void;
}

export function SessionHeader({ title, filesOpen, filesCount, onToggleFiles, onOpenSidebar, onShare, onHelp }: SessionHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line/80 bg-canvas/80 px-3 backdrop-blur-md sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onOpenSidebar} className="icon-btn md:hidden" aria-label="Open sidebar">
          <Menu className="h-[18px] w-[18px]" />
        </button>
        <h1 className="truncate text-[15px] font-semibold tracking-tight text-gray-900">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={onHelp} className="icon-btn" aria-label="Help" title="Help">
          <CircleHelp className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </button>
        <button type="button" onClick={onShare} className="icon-btn" aria-label="Share session" title="Share session">
          <Share2 className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </button>
        <button
          type="button"
          onClick={onToggleFiles}
          aria-pressed={filesOpen}
          title={filesOpen ? "Hide files" : "Show files"}
          className={cn(
            "focus-ring inline-flex h-9 items-center gap-2 rounded-xl px-2.5 text-[13px] font-medium transition-all duration-300 ease-spring active:scale-95",
            filesOpen ? "bg-primary-50 text-primary-700 ring-1 ring-primary/15" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
          )}
        >
          <FolderOpen className="h-[18px] w-[18px]" strokeWidth={1.9} />
          <span className="hidden sm:inline">Files</span>
          <span
            className={cn(
              "inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-[11px] font-semibold tabular-nums",
              filesOpen ? "bg-white text-primary-700" : "bg-gray-100 text-gray-500",
            )}
          >
            {filesCount}
          </span>
        </button>
      </div>
    </header>
  );
}
