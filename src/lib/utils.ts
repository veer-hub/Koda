import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function normalizeToken(raw: string): string {
  const lower = raw
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9.+#/]+/g, " ")
    .trim();

  const aliases: Record<string, string> = {
    ts: "typescript",
    js: "javascript",
    reactjs: "react",
    "react.js": "react",
    nextjs: "next.js",
    nodejs: "node.js",
    postgres: "postgresql",
    pgsql: "postgresql",
    tailwind: "tailwind css",
    tailwindcss: "tailwind css",
    oauth: "oauth 2.0",
    oauth2: "oauth 2.0",
    "oauth 2": "oauth 2.0",
    llms: "llm",
    "llm agents": "llm agents",
    "ai agents": "llm agents",
    agents: "llm agents",
    k8s: "kubernetes",
    otel: "opentelemetry",
    "rest apis": "rest api",
    rest: "rest api",
    gql: "graphql",
    websockets: "websockets",
    websocket: "websockets",
    "iit-b": "iit bombay",
    iitb: "iit bombay",
    "iit-d": "iit delhi",
    iitd: "iit delhi",
    "iit-m": "iit madras",
    iitm: "iit madras",
    "iit-k": "iit kanpur",
    iitk: "iit kanpur",
    "iit-kgp": "iit kharagpur",
    iitkgp: "iit kharagpur",
    "iit-r": "iit roorkee",
    iitr: "iit roorkee",
    "iit-g": "iit guwahati",
    iitg: "iit guwahati",
  };

  return aliases[lower] ?? lower;
}

export function formatRelativeDay(isoDate?: string): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
