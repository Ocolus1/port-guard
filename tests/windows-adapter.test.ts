import { describe, expect, it, vi } from "vitest";
import { createWindowsPortAdapter } from "../electron/ports/windows-adapter";

describe("createWindowsPortAdapter", () => {
  it("normalizes PowerShell port records", async () => {
    const runPowerShell = vi.fn().mockResolvedValue(
      JSON.stringify([
        {
          Protocol: "TCP",
          LocalAddress: "127.0.0.1",
          LocalPort: 5173,
          State: "Listen",
          OwningProcess: 4200,
          ProcessName: "node",
          ExecutablePath: "C:\\Program Files\\nodejs\\node.exe",
          CommandLine: "node vite",
          ParentProcessId: 100,
          ParentProcessName: "powershell.exe"
        }
      ])
    );
    const adapter = createWindowsPortAdapter({ runPowerShell });

    const records = await adapter.listPorts();

    expect(records[0]).toMatchObject({
      protocol: "TCP",
      localPort: 5173,
      pid: 4200,
      processName: "node",
      parentPid: 100,
      parentProcessName: "powershell.exe",
      category: "Developer",
      risk: "Low"
    });
  });

  it("refuses to stop a protected process", async () => {
    const runPowerShell = vi.fn().mockResolvedValue(
      JSON.stringify([
        {
          Protocol: "TCP",
          LocalAddress: "0.0.0.0",
          LocalPort: 135,
          State: "Listen",
          OwningProcess: 4,
          ProcessName: "System",
          ExecutablePath: "C:\\Windows\\System32\\ntoskrnl.exe",
          CommandLine: ""
        }
      ])
    );
    const adapter = createWindowsPortAdapter({ runPowerShell });

    const result = await adapter.stopProcess({ pid: 4, localPort: 135, protocol: "TCP" });

    expect(result.ok).toBe(false);
    expect(result.message).toContain("protected");
    expect(runPowerShell).toHaveBeenCalledTimes(1);
  });

  it("returns a structured access denied result when stopping fails", async () => {
    const runPowerShell = vi
      .fn()
      .mockResolvedValueOnce(
        JSON.stringify([
          {
            Protocol: "TCP",
            LocalAddress: "127.0.0.1",
            LocalPort: 3000,
            State: "Listen",
            OwningProcess: 4200,
            ProcessName: "node",
            ExecutablePath: "C:\\Program Files\\nodejs\\node.exe",
            CommandLine: "node vite"
          }
        ])
      )
      .mockRejectedValueOnce(new Error("Access is denied"));
    const adapter = createWindowsPortAdapter({ runPowerShell });

    const result = await adapter.stopProcess({ pid: 4200, localPort: 3000, protocol: "TCP" });

    expect(result.ok).toBe(false);
    expect(result.message).toContain("Administrator");
    expect(result.processName).toBe("node");
    expect(runPowerShell).toHaveBeenCalledTimes(2);
  });
});
