import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { classifyProcess } from "./risk";
import type { PortProtocol, PortRecord, PortState, StopRequest, StopResult } from "./types";

const execFileAsync = promisify(execFile);

interface RawPortRow {
  Protocol: PortProtocol;
  LocalAddress: string;
  LocalPort: number;
  State: PortState;
  OwningProcess: number;
  ProcessName?: string;
  ExecutablePath?: string;
  CommandLine?: string;
  ParentProcessId?: number;
  ParentProcessName?: string;
}

interface AdapterDeps {
  runPowerShell?: (script: string) => Promise<string>;
}

export interface WindowsPortAdapter {
  listPorts(): Promise<PortRecord[]>;
  stopProcess(request: StopRequest): Promise<StopResult>;
}

const discoveryScript = `
$ErrorActionPreference = "SilentlyContinue"
$processes = Get-CimInstance Win32_Process
$processById = @{}
foreach ($process in $processes) {
  $processById[[int]$process.ProcessId] = $process
}
$tcp = Get-NetTCPConnection -State Listen | ForEach-Object {
  $proc = $processById[[int]$_.OwningProcess]
  $parent = if ($proc -and $proc.ParentProcessId) { $processById[[int]$proc.ParentProcessId] } else { $null }
  [pscustomobject]@{
    Protocol = "TCP"
    LocalAddress = $_.LocalAddress
    LocalPort = [int]$_.LocalPort
    State = "Listen"
    OwningProcess = [int]$_.OwningProcess
    ProcessName = $proc.Name
    ExecutablePath = $proc.ExecutablePath
    CommandLine = $proc.CommandLine
    ParentProcessId = if ($proc.ParentProcessId) { [int]$proc.ParentProcessId } else { $null }
    ParentProcessName = $parent.Name
  }
}
$udp = Get-NetUDPEndpoint | ForEach-Object {
  $proc = $processById[[int]$_.OwningProcess]
  $parent = if ($proc -and $proc.ParentProcessId) { $processById[[int]$proc.ParentProcessId] } else { $null }
  [pscustomobject]@{
    Protocol = "UDP"
    LocalAddress = $_.LocalAddress
    LocalPort = [int]$_.LocalPort
    State = "Bound"
    OwningProcess = [int]$_.OwningProcess
    ProcessName = $proc.Name
    ExecutablePath = $proc.ExecutablePath
    CommandLine = $proc.CommandLine
    ParentProcessId = if ($proc.ParentProcessId) { [int]$proc.ParentProcessId } else { $null }
    ParentProcessName = $parent.Name
  }
}
@($tcp + $udp) | ConvertTo-Json -Depth 4
`;

async function defaultRunPowerShell(script: string): Promise<string> {
  const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], {
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 8
  });
  return stdout;
}

function parseRows(stdout: string): RawPortRow[] {
  if (stdout.trim().length === 0) return [];
  const parsed = JSON.parse(stdout) as RawPortRow | RawPortRow[];
  return Array.isArray(parsed) ? parsed : [parsed];
}

function normalizeRow(row: RawPortRow, refreshedAt: string): PortRecord {
  const processName = row.ProcessName || `PID ${row.OwningProcess}`;
  const classification = classifyProcess({
    pid: row.OwningProcess,
    processName,
    executablePath: row.ExecutablePath,
    commandLine: row.CommandLine
  });

  return {
    id: `${row.Protocol}-${row.LocalAddress}-${row.LocalPort}-${row.OwningProcess}`,
    protocol: row.Protocol,
    localAddress: row.LocalAddress,
    localPort: Number(row.LocalPort),
    state: row.State,
    pid: Number(row.OwningProcess),
    processName,
    executablePath: row.ExecutablePath,
    commandLine: row.CommandLine,
    parentPid: row.ParentProcessId,
    parentProcessName: row.ParentProcessName,
    category: classification.category,
    risk: classification.risk,
    isProtected: classification.isProtected,
    riskReason: classification.reason,
    refreshedAt
  };
}

export function createWindowsPortAdapter(deps: AdapterDeps = {}): WindowsPortAdapter {
  const runPowerShell = deps.runPowerShell ?? defaultRunPowerShell;

  return {
    async listPorts() {
      const stdout = await runPowerShell(discoveryScript);
      const refreshedAt = new Date().toISOString();
      return parseRows(stdout).map((row) => normalizeRow(row, refreshedAt));
    },

    async stopProcess(request) {
      const stoppedAt = new Date().toISOString();
      const records = await this.listPorts();
      const current = records.find(
        (record) => record.pid === request.pid && record.localPort === request.localPort && record.protocol === request.protocol
      );

      if (!current) {
        return {
          ok: false,
          message: "Port ownership changed or the process already exited.",
          pid: request.pid,
          localPort: request.localPort,
          stoppedAt
        };
      }

      if (current.isProtected) {
        return {
          ok: false,
          message: `Refused to stop protected process ${current.processName}.`,
          pid: request.pid,
          localPort: request.localPort,
          processName: current.processName,
          stoppedAt
        };
      }

      try {
        await runPowerShell(`Stop-Process -Id ${request.pid} -Force -ErrorAction Stop`);
        return {
          ok: true,
          message: `Stopped ${current.processName} on port ${request.localPort}.`,
          pid: request.pid,
          localPort: request.localPort,
          processName: current.processName,
          stoppedAt
        };
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : String(error);
        const accessDenied = /access is denied|permission|denied|unauthorized/i.test(rawMessage);
        const message = accessDenied
          ? `Access denied while stopping ${current.processName}. Reopen Port Guard as Administrator and try again.`
          : `Failed to stop ${current.processName}: ${rawMessage}`;
        return {
          ok: false,
          message,
          pid: request.pid,
          localPort: request.localPort,
          processName: current.processName,
          stoppedAt
        };
      }
    }
  };
}
