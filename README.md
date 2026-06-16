# Port Guard

Port Guard is a Windows desktop app for finding active local ports and safely stopping the process that owns a selected port.

It is built for the annoying developer moment when you run a React, Vite, Next.js, Python, or local API server and the terminal says the port is already in use.

Instead of hunting for the PID manually, open Port Guard, search the port, inspect the process, and stop it from one clean interface.

![Port Guard showing active local ports](port-guard.png)

## Why I Built It

I got tired of doing this:

```powershell
netstat -ano | findstr :3000
taskkill /PID 12345 /F
```

Those commands work, but they interrupt the flow. Port Guard turns that little terminal ritual into a visual workflow:

1. Search for the blocked port.
2. Confirm the process using it.
3. Stop the process.
4. Go back to the terminal and run the original command again.

## Features

- View active TCP and UDP listeners on Windows.
- Search by port, PID, process name, local address, path, command, protocol, category, or risk level.
- Classify processes as `Developer`, `Database`, `Browser`, `System`, or `Unknown`.
- Show risk levels so developer servers are easy to spot and system processes stand out.
- Block protected Windows processes such as PID `0`, PID `4`, `svchost`, `lsass`, and related system services.
- Re-check port ownership before stopping a process to avoid acting on stale data.
- Show recent stop attempts with the PID, port, process name, timestamp, and result message.
- Package as a Windows installer with Start Menu and Desktop shortcuts.

## Safety Notes

Port Guard can stop local processes, so use it with care.

The app includes guardrails:

- protected Windows processes are blocked by default
- high-risk processes require stronger confirmation
- port ownership is revalidated immediately before termination
- access denied errors are handled with a clear message
- privileged operating-system actions live in Electron's main process, not directly in the UI

If Windows denies access to stop a process, reopen Port Guard as Administrator and try again.

## Tech Stack

- Electron
- React
- TypeScript
- Vite
- Vitest
- Electron Builder
- PowerShell / Windows process APIs

## Getting Started

Install dependencies:

```powershell
npm install
```

Run in development:

```powershell
npm run dev
```

Run checks:

```powershell
npm run check
```

Build the app:

```powershell
npm run build
```

Package the Windows installer:

```powershell
npm run package
```

The packaged installer is written to:

```text
release/Port Guard Setup 0.1.0.exe
```

## Usage

1. Open Port Guard.
2. Search by port, PID, process name, path, command, protocol, or category.
3. Select the process using the blocked port.
4. Click the stop button.
5. Confirm the prompt.
6. Return to the terminal and rerun the original development command.

## Example

If Vite is stuck on port `5173`, search:

```text
5173
```

Port Guard will show the process using that port, usually something like `node.exe`.

After confirming it is safe to stop, click the stop action and rerun:

```powershell
npm run dev
```

## Project Structure

```text
port-guard/
  electron/
    main.ts                  # Electron window bootstrap
    preload.ts               # Typed renderer bridge
    ports/
      ipc.ts                 # IPC handlers and sender validation
      risk.ts                # Process category and risk classification
      types.ts               # Shared domain types
      windows-adapter.ts     # Windows port discovery and stop logic
  src/
    App.tsx                  # Main desktop UI
    lib/
      search.ts              # Search, filter, and sort helpers
      format.ts              # UI formatting helpers
  tests/                     # Risk, search, and adapter tests
```

## Verification

Current checks:

```powershell
npm run check
npm audit --audit-level=moderate
```

Expected result:

- TypeScript passes
- Vitest passes
- npm audit reports `0 vulnerabilities`

## Status

Port Guard is currently Windows-focused.

macOS and Linux support are not included yet because the process discovery and stop logic are intentionally isolated in a Windows adapter.

## License

No license has been added yet. Add one before treating this as an open-source project others can reuse.
