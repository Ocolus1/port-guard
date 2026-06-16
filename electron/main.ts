import { app, BrowserWindow, Menu } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { registerPortIpc } from "./ports/ipc";

const devServerUrl = process.env.VITE_DEV_SERVER_URL;
const packagedIndexUrl = () => pathToFileURL(path.join(__dirname, "../dist/index.html")).toString();

function isAllowedNavigationUrl(rawUrl: string): boolean {
  if (devServerUrl) {
    return rawUrl.startsWith(devServerUrl);
  }

  return rawUrl === packagedIndexUrl();
}

function createWindow() {
  Menu.setApplicationMenu(null);

  const mainWindow = new BrowserWindow({
    width: 1240,
    height: 780,
    minWidth: 980,
    minHeight: 680,
    title: "Port Guard",
    backgroundColor: "#101317",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedNavigationUrl(url)) {
      event.preventDefault();
    }
  });

  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  registerPortIpc();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
