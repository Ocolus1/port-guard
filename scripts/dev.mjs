import { spawn } from "node:child_process";
import net from "node:net";

const port = 5173;
const host = "127.0.0.1";
const devServerUrl = `http://${host}:${port}`;
const isWindows = process.platform === "win32";
const npmBin = isWindows ? "npm.cmd" : "npm";
const electronBin = isWindows ? "electron.cmd" : "electron";

function run(command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: "inherit",
    shell: false,
    ...options
  });

  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    if (code && code !== 0) process.exitCode = code;
  });

  return child;
}

function waitForPort(timeoutMs = 30_000) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const check = () => {
      const socket = net.createConnection({ host, port });
      socket.once("connect", () => {
        socket.end();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Timed out waiting for ${devServerUrl}`));
          return;
        }
        setTimeout(check, 250);
      });
    };

    check();
  });
}

const vite = run(npmBin, ["exec", "--", "vite", "--host", host, "--port", String(port), "--strictPort"]);

try {
  await Promise.race([
    waitForPort(),
    new Promise((_, reject) => {
      vite.once("exit", (code) => reject(new Error(`Vite exited before ${devServerUrl} was ready (code ${code ?? "unknown"}).`)));
    })
  ]);
  await new Promise((resolve, reject) => {
    const tsc = spawn(npmBin, ["exec", "--", "tsc", "-p", "tsconfig.node.json"], { stdio: "inherit", shell: false });
    tsc.once("exit", (code) => (code === 0 ? resolve() : reject(new Error("Electron TypeScript build failed."))));
  });

  const electron = run(electronBin, ["."], {
    env: {
      ...process.env,
      VITE_DEV_SERVER_URL: devServerUrl
    }
  });

  electron.once("exit", () => vite.kill());
} catch (error) {
  vite.kill();
  console.error(error);
  process.exit(1);
}
