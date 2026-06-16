import type { ProcessClassification, ProcessIdentity } from "./types";

const developerNames = [
  "node",
  "npm",
  "pnpm",
  "yarn",
  "bun",
  "python",
  "flask",
  "uvicorn",
  "dotnet",
  "java",
  "vite",
  "next",
  "react-scripts"
];

const databaseNames = ["postgres", "postgresql", "mysql", "mysqld", "redis-server", "redis", "mongod", "sqlservr"];
const browserNames = ["chrome", "msedge", "firefox", "brave", "opera", "code"];
const protectedNames = ["system", "registry", "smss", "csrss", "wininit", "services", "lsass", "svchost", "winlogon"];

function normalize(value?: string): string {
  return (value ?? "").toLowerCase();
}

function includesAny(value: string, needles: string[]): boolean {
  return needles.some((needle) => value.includes(needle));
}

export function classifyProcess(process: ProcessIdentity): ProcessClassification {
  const name = normalize(process.processName);
  const path = normalize(process.executablePath);
  const command = normalize(process.commandLine);
  const combined = `${name} ${path} ${command}`;

  if (process.pid === 0 || process.pid === 4 || includesAny(name, protectedNames) || path.startsWith("c:\\windows\\system32")) {
    const protectedByName = includesAny(name, protectedNames);
    return {
      category: "System",
      risk: "High",
      isProtected: process.pid === 0 || process.pid === 4 || protectedByName,
      reason: "Windows system process or protected system path"
    };
  }

  if (includesAny(combined, databaseNames)) {
    return { category: "Database", risk: "Medium", isProtected: false, reason: "Database or cache process" };
  }

  if (includesAny(combined, browserNames)) {
    return { category: "Browser", risk: "Medium", isProtected: false, reason: "Browser, editor, or desktop tool process" };
  }

  if (includesAny(combined, developerNames) || combined.includes("node_modules")) {
    return { category: "Developer", risk: "Low", isProtected: false, reason: "Common local development process" };
  }

  return { category: "Unknown", risk: "Medium", isProtected: false, reason: "Unrecognized listening process" };
}
