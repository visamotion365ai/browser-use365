export type StepStatus = "pending" | "active" | "done" | "error";

export interface AgentStep {
  id: string;
  title: string;
  detail?: string;
  ts?: number;
  status: StepStatus;
}

export interface ResponseBlock {
  label?: string;
  text: string;
  codes?: string[];
  suffix?: string;
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface FileItem {
  id: string;
  name: string;
  size: number;
  content: string;
}

export interface Session {
  id: string;
  title: string;
  badge?: string;
  prompt: string;
  createdAt: number;
  updatedAt: number;
  durationSec?: number;
  state: "done" | "working" | "error";
  steps: AgentStep[];
  blocks: ResponseBlock[];
  sources: SourceLink[];
  files: FileItem[];
  model: string;
  reasoning: Reasoning;
}

export type Reasoning = "Low" | "Medium" | "High" | "Xhigh";

export interface ModelOption {
  id: string;
  label: string;
  provider: string;
  costHint: number;
}

export type NavKey =
  | "home"
  | "agents"
  | "browsers"
  | "history"
  | "usage"
  | "configuration"
  | "setup"
  | "docs";
