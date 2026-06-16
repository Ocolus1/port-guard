import type { PortRecord, ProcessCategory } from "../../electron/ports/types";

export type CategoryFilter = ProcessCategory | "All";
export type SortKey = "smart" | "port" | "processName" | "pid" | "category" | "risk";
export type SortDirection = "asc" | "desc";

export interface PortQueryState {
  query: string;
  category: CategoryFilter;
  sortKey: SortKey;
  sortDirection: SortDirection;
}

const categoryRank: Record<ProcessCategory, number> = {
  Developer: 0,
  Database: 1,
  Browser: 2,
  Unknown: 3,
  System: 4
};

const riskRank = {
  Low: 0,
  Medium: 1,
  High: 2
};

function haystack(record: PortRecord): string {
  return [
    record.protocol,
    record.localAddress,
    record.localPort,
    record.pid,
    record.processName,
    record.executablePath,
    record.commandLine,
    record.category,
    record.risk
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function compareString(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

function compareRecords(a: PortRecord, b: PortRecord, sortKey: SortKey): number {
  if (sortKey === "smart") {
    return categoryRank[a.category] - categoryRank[b.category] || a.localPort - b.localPort || compareString(a.processName, b.processName);
  }
  if (sortKey === "port") return a.localPort - b.localPort;
  if (sortKey === "pid") return a.pid - b.pid;
  if (sortKey === "category") return compareString(a.category, b.category) || a.localPort - b.localPort;
  if (sortKey === "risk") return riskRank[a.risk] - riskRank[b.risk] || a.localPort - b.localPort;
  return compareString(a.processName, b.processName) || a.localPort - b.localPort;
}

export function filterAndSortPorts(records: PortRecord[], state: PortQueryState): PortRecord[] {
  const query = state.query.trim().toLowerCase();
  const filtered = records.filter((record) => {
    const categoryMatches = state.category === "All" || record.category === state.category;
    const queryMatches = query.length === 0 || haystack(record).includes(query);
    return categoryMatches && queryMatches;
  });

  const direction = state.sortDirection === "asc" ? 1 : -1;
  return [...filtered].sort((a, b) => compareRecords(a, b, state.sortKey) * direction);
}
