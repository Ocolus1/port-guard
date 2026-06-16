import type { PortRecord, StopRequest, StopResult } from "../../electron/ports/types";

declare global {
  interface Window {
    portGuard: {
      listPorts(): Promise<PortRecord[]>;
      stopProcess(request: StopRequest): Promise<StopResult>;
    };
  }
}

export {};
