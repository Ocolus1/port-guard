import {
  Activity,
  AlertTriangle,
  Clock3,
  Database,
  Globe2,
  HardDrive,
  Info,
  MoreVertical,
  Network,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Square,
  TerminalSquare,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { PortRecord, ProcessCategory, RiskLevel, StopResult } from "../electron/ports/types";
import { formatTime, shortPath } from "./lib/format";
import { filterAndSortPorts } from "./lib/search";
import type { CategoryFilter, SortKey } from "./lib/search";

type ActivityItem = StopResult & { id: string };
type ViewKey = "ports" | "activity" | "about";
type RiskFilter = RiskLevel | "All";

const riskFilters: RiskFilter[] = ["All", "Low", "Medium", "High"];

function categoryIcon(category: ProcessCategory) {
  if (category === "Developer") return <TerminalSquare size={18} />;
  if (category === "Database") return <Database size={18} />;
  if (category === "Browser") return <Globe2 size={18} />;
  if (category === "System") return <HardDrive size={18} />;
  return <Network size={18} />;
}

function riskLabel(record: PortRecord) {
  return record.isProtected ? "Protected" : record.risk;
}

export function App() {
  const [ports, setPorts] = useState<PortRecord[]>([]);
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("All");
  const [sortKey, setSortKey] = useState<SortKey>("smart");
  const [selected, setSelected] = useState<PortRecord | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<string>();
  const [error, setError] = useState<string>();
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [view, setView] = useState<ViewKey>("ports");

  async function refreshPorts() {
    setLoading(true);
    setError(undefined);
    try {
      const records = await window.portGuard.listPorts();
      setPorts(records);
      setLastRefresh(new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read active ports.");
      setPorts([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshPorts();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => void refreshPorts(), 5000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  const visiblePorts = useMemo(() => {
    const category: CategoryFilter = "All";
    const filtered = filterAndSortPorts(ports, { query, category, sortKey, sortDirection: "asc" });
    if (riskFilter === "All") return filtered;
    return filtered.filter((record) => record.risk === riskFilter);
  }, [ports, query, riskFilter, sortKey]);

  const selectedPidPorts = useMemo(() => {
    if (!selected) return [];
    return ports.filter((record) => record.pid === selected.pid);
  }, [ports, selected]);

  const protectedCount = ports.filter((record) => record.isProtected).length;
  const developerCount = ports.filter((record) => record.category === "Developer").length;

  async function stopPort(record: PortRecord) {
    const requiresStrongConfirmation = record.risk === "High" || record.category === "System";
    const message = requiresStrongConfirmation
      ? `Stop high-risk process ${record.processName} (PID ${record.pid}) on port ${record.localPort}?\n\nPath: ${record.executablePath ?? "Unavailable"}\nReason: ${record.riskReason}`
      : `Stop ${record.processName} (PID ${record.pid}) on port ${record.localPort}?`;
    if (!window.confirm(message)) return;

    try {
      const result = await window.portGuard.stopProcess({ pid: record.pid, localPort: record.localPort, protocol: record.protocol });
      setActivity((items) => [{ ...result, id: `${result.pid}-${result.localPort}-${result.stoppedAt}` }, ...items].slice(0, 12));
      await refreshPorts();
    } catch (err) {
      const stoppedAt = new Date().toISOString();
      const result: ActivityItem = {
        id: `${record.pid}-${record.localPort}-${stoppedAt}`,
        ok: false,
        message: err instanceof Error ? err.message : "Failed to stop process.",
        pid: record.pid,
        localPort: record.localPort,
        processName: record.processName,
        stoppedAt
      };
      setActivity((items) => [result, ...items].slice(0, 12));
    }
  }

  return (
    <main className="desktop-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Shield size={34} />
          </div>
          <div>
            <h1>Port Guard</h1>
            <p>v0.1.0</p>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary">
          <button className={view === "ports" ? "active" : ""} onClick={() => setView("ports")}>
            <Network size={19} />
            Active Ports
          </button>
          <button className={view === "activity" ? "active" : ""} onClick={() => setView("activity")}>
            <Activity size={19} />
            Recent Activity
          </button>
          <button className={view === "about" ? "active" : ""} onClick={() => setView("about")}>
            <Info size={19} />
            About
          </button>
        </nav>

        <div className="sidebar-stats">
          <div>
            <span>Active listeners</span>
            <strong>{ports.length}</strong>
          </div>
          <div>
            <span>Developer ports</span>
            <strong>{developerCount}</strong>
          </div>
          <div>
            <span>Protected</span>
            <strong>{protectedCount}</strong>
          </div>
          <div>
            <span>Last refresh</span>
            <strong>{formatTime(lastRefresh)}</strong>
          </div>
        </div>

        <div className="protection-status">
          <ShieldCheck size={20} />
          Protection Enabled
        </div>
      </aside>

      <section className="main-panel">
        {view === "ports" && (
          <>
            <header className="content-header">
              <div>
                <h2>Active Ports</h2>
                <p>Real-time overview of ports listening on this system.</p>
              </div>
              <button className="refresh-link" onClick={() => void refreshPorts()} disabled={loading}>
                <RefreshCw size={17} className={loading ? "spin" : ""} />
                Refresh
              </button>
            </header>

            <section className="toolbar">
              <label className="search-box">
                <Search size={20} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ports, processes, addresses..." />
                {query.length > 0 && (
                  <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                    <X size={16} />
                  </button>
                )}
              </label>
              <label className="select-control">
                <SlidersHorizontal size={17} />
                <select value={riskFilter} onChange={(event) => setRiskFilter(event.target.value as RiskFilter)} aria-label="Filter by risk">
                  {riskFilters.map((item) => (
                    <option key={item} value={item}>
                      {item === "All" ? "All Risks" : `${item} Risk`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="select-control compact">
                <select value={sortKey} onChange={(event) => setSortKey(event.target.value as SortKey)} aria-label="Sort ports">
                  <option value="smart">Smart sort</option>
                  <option value="port">Port</option>
                  <option value="processName">Process</option>
                  <option value="pid">PID</option>
                  <option value="category">Category</option>
                  <option value="risk">Risk</option>
                </select>
              </label>
              <label className="auto-toggle">
                <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
                Auto
              </label>
            </section>

            {error && (
              <div className="error-banner">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <section className="ports-card">
              <div className="ports-table-wrap">
                <table className="ports-table">
                  <thead>
                    <tr>
                      <th>Local Address</th>
                      <th>Port</th>
                      <th>Protocol</th>
                      <th>Process</th>
                      <th>PID</th>
                      <th>Risk</th>
                      <th>Action</th>
                      <th aria-label="More actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePorts.map((record) => (
                      <tr key={record.id} className={selected?.id === record.id ? "selected" : ""} onClick={() => setSelected(record)}>
                        <td>{record.localAddress}</td>
                        <td>{record.localPort}</td>
                        <td>{record.protocol}</td>
                        <td>
                          <span className={`process-cell ${record.category.toLowerCase()}`}>
                            {categoryIcon(record.category)}
                            <span title={record.executablePath}>{record.processName}</span>
                          </span>
                        </td>
                        <td>{record.pid}</td>
                        <td>
                          <span className={`risk-pill ${riskLabel(record).toLowerCase()}`}>{riskLabel(record)}</span>
                        </td>
                        <td>
                          <button
                            className={record.isProtected ? "protected-button" : "stop-button"}
                            onClick={(event) => {
                              event.stopPropagation();
                              if (!record.isProtected) void stopPort(record);
                            }}
                            disabled={record.isProtected}
                          >
                            {record.isProtected ? "Protected" : "Stop"}
                          </button>
                        </td>
                        <td>
                          <button
                            className="more-button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelected(record);
                            }}
                            aria-label={`Details for ${record.processName}`}
                          >
                            <MoreVertical size={18} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {visiblePorts.length === 0 && (
                      <tr>
                        <td colSpan={8} className="empty-row">
                          No active ports match this search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <footer className="table-footer">
                <span>
                  Showing {visiblePorts.length === 0 ? 0 : 1} to {visiblePorts.length} of {ports.length} results
                </span>
                <span>{loading ? "Refreshing..." : "Ready"}</span>
              </footer>
            </section>

            {selected && (
              <section className="details-drawer">
                <div>
                  <h3>{selected.processName}</h3>
                  <p>
                    PID {selected.pid} on {selected.protocol} {selected.localAddress}:{selected.localPort}
                  </p>
                </div>
                <div className="detail-grid">
                  <span>Risk</span>
                  <strong>{riskLabel(selected)}</strong>
                  <span>Reason</span>
                  <strong>{selected.riskReason}</strong>
                  <span>Path</span>
                  <strong>{shortPath(selected.executablePath)}</strong>
                  <span>Parent</span>
                  <strong>
                    {selected.parentProcessName
                      ? `${selected.parentProcessName}${selected.parentPid ? ` (${selected.parentPid})` : ""}`
                      : selected.parentPid ?? "Unavailable"}
                  </strong>
                  <span>Same PID</span>
                  <strong>{selectedPidPorts.map((record) => `${record.protocol} ${record.localAddress}:${record.localPort}`).join(", ")}</strong>
                </div>
                <button className="drawer-close" onClick={() => setSelected(null)}>
                  Close details
                </button>
              </section>
            )}
          </>
        )}

        {view === "activity" && (
          <section className="simple-view">
            <header className="content-header">
              <div>
                <h2>Recent Activity</h2>
                <p>Stop attempts and their results appear here.</p>
              </div>
            </header>
            <div className="activity-list">
              {activity.length === 0 ? (
                <div className="empty-panel">
                  <Clock3 size={30} />
                  <strong>No stop attempts yet</strong>
                  <span>When you stop a process, the result will show up here.</span>
                </div>
              ) : (
                activity.map((item) => (
                  <div key={item.id} className={item.ok ? "activity-item ok" : "activity-item failed"}>
                    <strong>{item.ok ? "Stopped" : "Failed"}</strong>
                    <span>
                      {item.processName ?? "Unknown process"} PID {item.pid} on port {item.localPort}
                    </span>
                    <span>{item.message}</span>
                    <small>{formatTime(item.stoppedAt)}</small>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {view === "about" && (
          <section className="simple-view">
            <header className="content-header">
              <div>
                <h2>About Port Guard</h2>
                <p>A small Windows utility for freeing local development ports safely.</p>
              </div>
            </header>
            <div className="about-grid">
              <div>
                <ShieldCheck size={26} />
                <h3>Protection-first</h3>
                <p>System processes are blocked, risky rows are called out, and stop actions are revalidated before execution.</p>
              </div>
              <div>
                <Search size={26} />
                <h3>Search-led workflow</h3>
                <p>Find ports by number, process, PID, address, path, command, protocol, category, or risk.</p>
              </div>
              <div>
                <ShieldOff size={26} />
                <h3>Local only</h3>
                <p>Port Guard manages listeners on this Windows machine. It does not monitor remote machines.</p>
              </div>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
