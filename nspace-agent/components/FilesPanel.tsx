"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Download, FileText, X } from "lucide-react";

import { formatBytes } from "@/lib/data";
import type { FileItem } from "@/lib/types";
import { useIsMobile } from "@/lib/useIsMobile";

interface FilesPanelProps {
  open: boolean;
  files: FileItem[];
  onClose: () => void;
}

function download(file: FileItem) {
  const blob = new Blob([file.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function FilesPanel({ open, files, onClose }: FilesPanelProps) {
  const isMobile = useIsMobile();

  const content = (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-line/80 px-4">
        <h2 className="text-[14px] font-semibold tracking-tight text-gray-900">Files ({files.length})</h2>
        <button type="button" onClick={onClose} className="icon-btn" aria-label="Close files panel" title="Close">
          <X className="h-[18px] w-[18px]" />
        </button>
      </div>

      <div className="flex items-center justify-between border-b border-line/60 px-4 py-3">
        <span className="text-[12px] font-medium text-gray-500">
          {files.length} {files.length === 1 ? "file" : "files"}
        </span>
        <button
          type="button"
          disabled={files.length === 0}
          onClick={() => files.forEach(download)}
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-primary transition-colors hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2.2} />
          Download all
        </button>
      </div>

      <div className="scroll-slim flex-1 overflow-y-auto p-3">
        {files.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-4 py-10 text-center">
            <FileText className="h-5 w-5 text-gray-300" />
            <p className="text-[12.5px] leading-5 text-gray-400">
              Files the agent writes during a run show up here — notes, tables and exports.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {files.map((file) => (
              <li
                key={file.id}
                className="group flex items-center gap-3 rounded-2xl border border-transparent px-3 py-2.5 transition-all duration-300 ease-spring hover:border-line hover:bg-gray-50/80"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <FileText className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-gray-800">{file.name}</span>
                  <span className="block text-[11.5px] font-medium tabular-nums text-gray-400">{formatBytes(file.size)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => download(file)}
                  className="icon-btn h-8 w-8"
                  aria-label={`Download ${file.name}`}
                  title={`Download ${file.name}`}
                >
                  <Download className="h-[16px] w-[16px]" strokeWidth={1.9} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );

  if (isMobile) {
    return (
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="files-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-40 bg-gray-900/25 backdrop-blur-sm"
              onClick={onClose}
            />
            <motion.aside
              key="files-drawer"
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 right-0 z-50 flex w-[300px] max-w-[85vw] flex-col border-l border-line bg-white shadow-float"
            >
              {content}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          key="files-panel"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 300, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex h-dvh shrink-0 flex-col overflow-hidden border-l border-line bg-white"
        >
          <div className="flex h-full w-[300px] flex-col">{content}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
