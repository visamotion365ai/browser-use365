import type { ModelOption, Reasoning, Session } from "./types";

export const USER = {
  name: "AI AGENT Wallet",
  email: "ops@nspaceagent.dev",
  initials: "AW",
};

export const API_KEY = "bu_live_7f3c9a2e4b8d4e61a0c5f2d9e7b13c84";

export const MODELS: ModelOption[] = [
  { id: "gpt-5.6-luna", label: "GPT-5.6 Luna", provider: "OpenAI", costHint: 0.03 },
  { id: "deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash", provider: "DeepSeek", costHint: 0.01 },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", provider: "Google", costHint: 0.02 },
  { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5", provider: "Anthropic", costHint: 0.04 },
];

export const REASONING_LEVELS: Reasoning[] = ["Low", "Medium", "High", "Xhigh"];

export const REASONING_MULTIPLIER: Record<Reasoning, number> = {
  Low: 0.6,
  Medium: 1,
  High: 1.4,
  Xhigh: 1.9,
};

export function estimateCost(modelId: string, reasoning: Reasoning): number {
  const model = MODELS.find((m) => m.id === modelId) ?? MODELS[0];
  return Math.max(0.01, Math.round(model.costHint * REASONING_MULTIPLIER[reasoning] * 100) / 100);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

const TIME_FORMAT = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

export function formatTime(ts: number): string {
  return TIME_FORMAT.format(new Date(ts));
}

const HOUR = 3600_000;
const NOW = Date.UTC(2026, 11, 25, 6, 0, 0);

export const SEED_SESSIONS: Session[] = [
  {
    id: "ses_8f21c4",
    title: "Audit browser-use docs for dead links",
    badge: "READ-ONLY PUBLIC WEB TASK",
    prompt:
      "Open https://docs.browser-use.com/open-source/browsers and check every link on the page for 404s. Report the failing links with their status codes and what each one was supposed to point to.",
    createdAt: NOW - 1.5 * HOUR,
    updatedAt: NOW - 1.5 * HOUR + 77_000,
    durationSec: 77,
    state: "done",
    model: "gpt-5.6-luna",
    reasoning: "High",
    steps: [
      { id: "s1", title: "Opened docs page in a clean browser profile", detail: "https://docs.browser-use.com/open-source/browsers", status: "done" },
      { id: "s2", title: "Extracted 38 outbound links from the article body", detail: "Anchors, sidebar nav and inline code links", status: "done" },
      { id: "s3", title: "Requested each link and recorded the HTTP status", detail: "38 requests · 4 retries on slow hosts", status: "done" },
      { id: "s4", title: "Re-checked the 3 failing links from a second tab", detail: "Confirmed persistent errors, not rate limits", status: "done" },
      { id: "s5", title: "Wrote the findings and saved the raw table to MEMORY.md", detail: "MEMORY.md · 249 B", status: "done" },
    ],
    blocks: [
      { label: "38 links checked:", text: "34 resolve correctly, 3 return an error, and 1 is missing entirely from the deployed docs." },
      { label: "Dead endpoint:", text: "the legacy install path returns", codes: ["404 Not Found"], suffix: "and is still linked from the migration callout." },
      { label: "Stale anchor:", text: "the in-page link to", codes: ["/agent"], suffix: "lands on a 301 chain that ends on a blank page." },
      { label: "Auth guide:", text: "the Browser Use Cloud quickstart links to an older", codes: ["/new-api-key"], suffix: "route that now answers 410 Gone." },
      { label: "Working fine:", text: "GitHub, PyPI, Mintlify and all Discord/Docs badges returned 200 from a Dhaka egress IP." },
    ],
    sources: [
      { title: "docs.browser-use.com/open-source/browsers", url: "https://docs.browser-use.com/open-source/browsers" },
      { title: "docs.browser-use.com/open-source/migrating", url: "https://docs.browser-use.com/open-source/migrating" },
      { title: "docs.browser-use.com/cloud/quickstart", url: "https://docs.browser-use.com/cloud/quickstart" },
    ],
    files: [
      {
        id: "f1",
        name: "MEMORY.md",
        size: 249,
        content:
          "# Dead link audit\n\n- 38 links checked, 3 failing\n- 404: legacy install path (/agent)\n- 410: /new-api-key\n- 301 loop: migration callout anchor\n",
      },
    ],
  },
  {
    id: "ses_5c90a1",
    title: "Compare pricing pages of 3 competitors",
    badge: "PUBLIC WEB RESEARCH",
    prompt:
      "Visit the pricing pages of Browser Use, Apify and Playwright MCP. Build a table of entry price, per-hour browser cost and free tier limits.",
    createdAt: NOW - 4 * HOUR,
    updatedAt: NOW - 4 * HOUR + 142_000,
    durationSec: 142,
    state: "done",
    model: "claude-sonnet-4-5",
    reasoning: "Xhigh",
    steps: [
      { id: "s1", title: "Opened the three pricing pages in parallel tabs", status: "done" },
      { id: "s2", title: "Extracted plan tables and normalized the units", detail: "Monthly seat price vs. browser-hour credits", status: "done" },
      { id: "s3", title: "Checked each FAQ for hidden limits", detail: "Free tier concurrency, overage rate, minimum commit", status: "done" },
      { id: "s4", title: "Cross-checked numbers against the billing docs", status: "done" },
    ],
    blocks: [
      { label: "Entry price:", text: "Browser Use is the only one with a pay-as-you-go tier; the other two start on a monthly seat." },
      { label: "Cheapest browser-hour:", text: "Apify at roughly", codes: ["$0.02/hr"], suffix: "on a committed plan." },
      { label: "Free tier:", text: "Playwright MCP is free but self-hosted; no managed concurrency." },
      { label: "Recommendation:", text: "start on the pay-as-you-go tier, move to seats once daily runs exceed roughly", codes: ["120 browser-hours"] },
    ],
    sources: [
      { title: "browser-use.com/pricing", url: "https://browser-use.com/pricing" },
      { title: "apify.com/pricing", url: "https://apify.com/pricing" },
      { title: "github.com/microsoft/playwright-mcp", url: "https://github.com/microsoft/playwright-mcp" },
    ],
    files: [
      {
        id: "f2",
        name: "pricing-table.md",
        size: 611,
        content: "# Pricing comparison\n\n| Vendor | Entry | Browser-hour | Free tier |\n| --- | --- | --- | --- |\n| Browser Use | PAYG | $0.02 | $15 credit |\n| Apify | Seat | ~$0.02 committed | Trial |\n| Playwright MCP | Self-hosted | $0 | Unlimited |\n",
      },
    ],
  },
  {
    id: "ses_2d77b3",
    title: "Find 404 endpoints on the agent API",
    prompt:
      "Crawl the public API reference on docs.browser-use.com and list every endpoint path that returns 404 or 405 when called with no body.",
    createdAt: NOW - 26 * HOUR,
    updatedAt: NOW - 26 * HOUR + 95_000,
    durationSec: 95,
    state: "done",
    model: "deepseek-v4.1-flash",
    reasoning: "Medium",
    steps: [
      { id: "s1", title: "Indexed the API reference pages", detail: "21 endpoints found in the navigation", status: "done" },
      { id: "s2", title: "Probed each path with an empty POST", detail: "Rate-limited to 1 request / 400ms", status: "done" },
      { id: "s3", title: "Grouped the failures by status code", status: "done" },
    ],
    blocks: [
      { label: "21 endpoints probed:", text: "17 answered with a validation error as expected." },
      { label: "Broken route:", text: "POST", codes: ["/api/v4/browsers/{id}/proxy"], suffix: "returns 404 — the docs say 200." },
      { label: "Method mismatch:", text: "PATCH", codes: ["/api/v4/agents/{id}"], suffix: "answers 405; the page documents it as supported." },
    ],
    sources: [
      { title: "docs.browser-use.com/cloud/api-v4", url: "https://docs.browser-use.com/cloud/api-v4" },
    ],
    files: [],
  },
  {
    id: "ses_9a10e4",
    title: "Book a driving test slot in Stockholm",
    badge: "READ-ONLY PUBLIC WEB TASK",
    prompt:
      "Find the earliest available driving test slot in Stockholm and note the centre, date and time. Do not submit any booking.",
    createdAt: NOW - 3 * 24 * HOUR,
    updatedAt: NOW - 3 * 24 * HOUR + 63_000,
    durationSec: 63,
    state: "done",
    model: "gemini-2.5-pro",
    reasoning: "Low",
    steps: [
      { id: "s1", title: "Opened the booking portal and accepted cookies", status: "done" },
      { id: "s2", title: "Searched Stockholm centres for the next 4 weeks", status: "done" },
      { id: "s3", title: "Read the earliest slot and left the page without booking", status: "done" },
    ],
    blocks: [
      { label: "Earliest slot:", text: "Farsta centre on Monday at 08:15, with two later slots the same afternoon." },
      { label: "Note:", text: "the form was left untouched — nothing was submitted." },
    ],
    sources: [{ title: "korkortonline.se", url: "https://www.korkortonline.se/en/" }],
    files: [],
  },
];
