export type PortProtocol = "TCP" | "UDP";
export type ProcessCategory = "Developer" | "System" | "Database" | "Browser" | "Unknown";
export type RiskLevel = "Low" | "Medium" | "High";
export type PortState = "Listen" | "Bound";

export interface ProcessIdentity {
  pid: number;
  processName: string;
  executablePath?: string;
  commandLine?: string;
  parentPid?: number;
  parentProcessName?: string;
}

export interface ProcessClassification {
  category: ProcessCategory;
  risk: RiskLevel;
  isProtected: boolean;
  reason: string;
}

export interface PortRecord extends ProcessIdentity {
  id: string;
  protocol: PortProtocol;
  localAddress: string;
  localPort: number;
  state: PortState;
  category: ProcessCategory;
  risk: RiskLevel;
  isProtected: boolean;
  riskReason: string;
  refreshedAt: string;
}

export interface StopRequest {
  pid: number;
  localPort: number;
  protocol: PortProtocol;
}

export interface StopResult {
  ok: boolean;
  message: string;
  pid: number;
  localPort: number;
  processName?: string;
  stoppedAt: string;
}
