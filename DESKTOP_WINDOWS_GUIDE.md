# CODEFREE — Windows 10/11 Desktop Setup & Installer Guide

CODEFREE is a standalone **Electron + Node.js + React/Monaco** desktop IDE for Windows 10 and Windows 11. It connects directly to your local filesystem, PowerShell terminal, Git CLI, and local Ollama server (`http://localhost:11434`), while keeping Google Gemini available as an optional cloud provider via Windows OS-encrypted `safeStorage`.

> **Environment Note:** Because the cloud build preview runs in a Linux browser container, Electron binaries are not installed in this repository's `node_modules` by default. Follow the steps below on your Windows machine to launch the desktop window and build the `.exe` installer.

---

## 1. Prerequisites (Windows 10 / 11)

1. **Node.js 20 LTS or newer**: https://nodejs.org/
2. **Git for Windows** (required for Source Control diffs/commits): https://git-scm.com/download/win
3. **Ollama for Windows** (primary local AI model runtime): https://ollama.com/download/windows

Verify in PowerShell:

```powershell
node -v
git --version
ollama --version
```

---

## 2. Install Project & Electron Dependencies

Open PowerShell in the project root folder and run:

```powershell
npm install
```

---

## 3. Set Up Local Ollama (`qwen2.5-coder:3b`)

Start Ollama (if not already running in the system tray) and pull a coding model:

```powershell
ollama serve
```

In a second PowerShell window:

```powershell
ollama pull qwen2.5-coder:3b
ollama list
```

> CODEFREE **never** auto-downloads models without your explicit confirmation. You can also check or pull models from **Settings → Models** inside the desktop app.

---

## 4. Launch CODEFREE as a Desktop Window (Dev)

```powershell
npm run desktop:dev
```

This will:
1. Build the React + Monaco frontend into `dist/`.
2. Bundle the hardened Electron main process (`dist-electron/main.cjs`), sandboxed preload script (`dist-electron/preload.cjs`), and local loopback Express backend (`dist-electron/server.cjs`).
3. Launch CODEFREE in its own native Windows window (no browser needed).

### Security posture
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Renderer talks only through the explicit `window.devpilotDesktop` preload bridge and loopback `http://127.0.0.1:<random-port>`.
- Local disk, shell terminal, and localhost Ollama routes enforce strict loopback checks (`403` for any remote/proxied caller).
- Secret files (`.env`, `.pem`, `.key`, `.ssh/`, `.aws/`, credentials, `.git/config`) are blocked from AI context and Git auto-staging.
- Optional Gemini API keys are stored encrypted using Electron `safeStorage` (Windows DPAPI) and injected into the backend process environment only—never exposed to renderer code.

---

## 5. Build the Windows `.exe` Installer (NSIS)

```powershell
npm run dist:win
```

Output installer:
```text
release\CODEFREE-Setup-0.1.0.exe
```

Features of the NSIS installer:
- Supports Windows 10 and Windows 11 (x64).
- Allows choosing the installation directory.
- Creates Desktop and Start Menu shortcuts.
- Preserves workspace history and settings in the existing `%APPDATA%\DevPilot AI` data directory on uninstall for rebrand compatibility.

*(Optional)* Type-check the Electron TypeScript sources independently with:
```powershell
npm run desktop:typecheck
```

---

## 6. Using Local Features Inside CODEFREE

- **Open Folder** (`Ctrl+O` or Explorer toolbar): Opens the native Windows folder picker. Remembers the last opened folder and recent workspaces.
- **Real Filesystem**: Create, open, edit, rename, delete, Save (`Ctrl+S`), Save All (`Ctrl+Shift+S`), Refresh, filter files, and global code search.
- **Real Terminal**: Multi-session `powershell.exe` terminal with streaming stdout/stderr, live `cwd`, `+` new session tabs, and Stop button (kills process tree via `taskkill /T /F`).
- **Source Control**: Real `git status`, `git diff` vs `HEAD`, commit (secret files excluded), and revert via `git` CLI.
- **AI Agent**: Reads and searches the selected workspace, proposes file changes with diffs, and refreshes changed files after approved writes.
- **Approval Controls**: File changes and terminal commands pause for approval. Terminal approvals display the exact command, risk level, and out-of-workspace flag; rename and delete operations also require approval.

---

## 7. Troubleshooting

- **Windows SmartScreen warning on unsigned `.exe`**: Click *More info → Run anyway* for your locally built installer, or configure a code-signing certificate in `electron-builder.yml` for distribution.
- **Ollama unreachable**: Confirm `ollama serve` is listening on `http://localhost:11434`. Test `curl http://localhost:11434/api/version` in PowerShell.
- **PowerShell script execution policy error**: Run scripts with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` if `npm`/`npx` scripts are blocked.
- **Git not detected**: Install Git for Windows and ensure `git.exe` is in your Windows `PATH`, then restart CODEFREE.
- **Electron download blocked by corporate proxy**: Set `ELECTRON_MIRROR` or `HTTPS_PROXY` before running `npm install --save-dev electron electron-builder`.
