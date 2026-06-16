import { contextBridge, ipcRenderer } from "electron";
import type { PortRecord, StopRequest, StopResult } from "./ports/types";

const api = {
  listPorts: (): Promise<PortRecord[]> => ipcRenderer.invoke("ports:list"),
  stopProcess: (request: StopRequest): Promise<StopResult> => ipcRenderer.invoke("ports:stop", request)
};

contextBridge.exposeInMainWorld("portGuard", api);
