import { describe, expect, it } from "vitest";
import { classifyProcess } from "../electron/ports/risk";

describe("classifyProcess", () => {
  it("marks node development servers as low-risk developer processes", () => {
    const result = classifyProcess({
      pid: 1200,
      processName: "node",
      executablePath: "C:\\Program Files\\nodejs\\node.exe",
      commandLine: "node C:\\repo\\app\\node_modules\\vite\\bin\\vite.js"
    });

    expect(result.category).toBe("Developer");
    expect(result.risk).toBe("Low");
    expect(result.isProtected).toBe(false);
  });

  it("marks database processes as medium risk", () => {
    const result = classifyProcess({
      pid: 5432,
      processName: "postgres",
      executablePath: "C:\\Program Files\\PostgreSQL\\bin\\postgres.exe",
      commandLine: "postgres -D data"
    });

    expect(result.category).toBe("Database");
    expect(result.risk).toBe("Medium");
  });

  it("blocks protected Windows system processes", () => {
    const result = classifyProcess({
      pid: 4,
      processName: "System",
      executablePath: "C:\\Windows\\System32\\ntoskrnl.exe",
      commandLine: ""
    });

    expect(result.category).toBe("System");
    expect(result.risk).toBe("High");
    expect(result.isProtected).toBe(true);
  });

  it("blocks PID 0 system listeners", () => {
    const result = classifyProcess({
      pid: 0,
      processName: "Idle",
      executablePath: "",
      commandLine: ""
    });

    expect(result.category).toBe("System");
    expect(result.risk).toBe("High");
    expect(result.isProtected).toBe(true);
  });

  it("blocks named Windows service host processes", () => {
    const result = classifyProcess({
      pid: 884,
      processName: "svchost",
      executablePath: "C:\\Windows\\System32\\svchost.exe",
      commandLine: "svchost.exe -k netsvcs"
    });

    expect(result.category).toBe("System");
    expect(result.risk).toBe("High");
    expect(result.isProtected).toBe(true);
  });
});
