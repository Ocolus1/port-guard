import { describe, expect, it } from "vitest";
import type { PortRecord } from "../electron/ports/types";
import { filterAndSortPorts } from "../src/lib/search";

const records: PortRecord[] = [
  {
    id: "tcp-3000-100",
    protocol: "TCP",
    localAddress: "127.0.0.1",
    localPort: 3000,
    state: "Listen",
    pid: 100,
    processName: "node",
    executablePath: "C:\\Program Files\\nodejs\\node.exe",
    commandLine: "vite --host 127.0.0.1",
    category: "Developer",
    risk: "Low",
    isProtected: false,
    riskReason: "Common local development process",
    refreshedAt: "2026-06-16T10:00:00.000Z"
  },
  {
    id: "tcp-5432-200",
    protocol: "TCP",
    localAddress: "0.0.0.0",
    localPort: 5432,
    state: "Listen",
    pid: 200,
    processName: "postgres",
    executablePath: "C:\\Program Files\\PostgreSQL\\bin\\postgres.exe",
    commandLine: "postgres -D data",
    category: "Database",
    risk: "Medium",
    isProtected: false,
    riskReason: "Database or cache process",
    refreshedAt: "2026-06-16T10:00:00.000Z"
  }
];

describe("filterAndSortPorts", () => {
  it("searches by port and process command", () => {
    expect(filterAndSortPorts(records, { query: "3000", category: "All", sortKey: "smart", sortDirection: "asc" })).toHaveLength(1);
    expect(filterAndSortPorts(records, { query: "vite", category: "All", sortKey: "smart", sortDirection: "asc" })[0].processName).toBe("node");
  });

  it("filters by category", () => {
    const result = filterAndSortPorts(records, { query: "", category: "Database", sortKey: "smart", sortDirection: "asc" });
    expect(result.map((record) => record.localPort)).toEqual([5432]);
  });

  it("smart-sorts developer servers first", () => {
    const result = filterAndSortPorts([...records].reverse(), { query: "", category: "All", sortKey: "smart", sortDirection: "asc" });
    expect(result.map((record) => record.localPort)).toEqual([3000, 5432]);
  });
});
