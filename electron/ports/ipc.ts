import { ipcMain, type IpcMainInvokeEvent } from "electron";
import type { StopRequest } from "./types";
import { createWindowsPortAdapter } from "./windows-adapter";

export function isTrustedPortGuardUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    const devServerUrl = process.env.VITE_DEV_SERVER_URL;

    if (devServerUrl) {
      return url.origin === new URL(devServerUrl).origin;
    }

    return url.protocol === "file:" && url.pathname.endsWith("/dist/index.html");
  } catch {
    return false;
  }
}

function assertTrustedSender(event: IpcMainInvokeEvent) {
  const senderUrl = event.senderFrame?.url;
  if (!senderUrl) {
    throw new Error("Blocked Port Guard IPC call from a sender without frame information.");
  }
  if (!isTrustedPortGuardUrl(senderUrl)) {
    throw new Error(`Blocked Port Guard IPC call from untrusted sender: ${senderUrl}`);
  }
}

export function registerPortIpc() {
  const adapter = createWindowsPortAdapter();

  ipcMain.handle("ports:list", async (event) => {
    assertTrustedSender(event);
    return adapter.listPorts();
  });
  ipcMain.handle("ports:stop", async (event, request: StopRequest) => {
    assertTrustedSender(event);
    return adapter.stopProcess(request);
  });
}
