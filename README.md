# CODEFREE

CODEFREE is a Windows desktop coding IDE built with Electron, React, Vite, TypeScript, and Monaco. It supports local workspaces, file editing, PowerShell terminals, Git, and an AI assistant using Ollama or Gemini.

## Run on Windows

Prerequisites: Node.js 20 LTS or newer, Git for Windows, and (for local AI) Ollama.

```powershell
npm install
npm run desktop:dev
```

The desktop app stores its workspace state and encrypted Gemini key in the existing `%APPDATA%\DevPilot AI` data directory to preserve settings across the CODEFREE rebrand. Configure Gemini from the app's Settings; Ollama uses `http://localhost:11434` by default and discovers installed models dynamically.

## Build and validate

```powershell
npm run desktop:typecheck
npm run build
npm run desktop:compile
npm run dist:win
```

See [DESKTOP_WINDOWS_GUIDE.md](./DESKTOP_WINDOWS_GUIDE.md) for Windows setup, packaging, security, and troubleshooting details.

## Agent safety

The agent reads and searches the active workspace through server-side tools. File changes are validated, shown as diffs, and require approval; terminal commands always require approval. Secret files are excluded, and workspace paths are confined to the selected folder.
