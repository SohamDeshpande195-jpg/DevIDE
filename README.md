# CODEFREE 🚀

### An AI-Powered Desktop IDE for Modern Software Development

**Build. Code. Debug. Create.**

CODEFREE is an AI-powered desktop Integrated Development Environment (IDE) designed to simplify and improve the software development experience.

It brings together a modern code editor, AI-powered coding assistance, local and cloud AI model integration, project management, and an integrated development workflow in one desktop application.

With support for **Google Gemini API** and **Ollama (Local AI)**, CODEFREE aims to give developers the flexibility to choose how they use AI while maintaining control over their development environment.

Whether you are learning programming, building applications, debugging projects, or exploring AI-assisted development, CODEFREE aims to make the entire process more accessible and efficient.

---

## 📌 Table of Contents

- [About CODEFREE](#-about-codefree)
- [Why CODEFREE?](#-why-codefree)
- [Key Features](#-key-features)
- [AI Provider Integration](#-ai-provider-integration)
- [Integrated Development Environment](#-integrated-development-environment)
- [Technology Stack](#-technology-stack)
- [Architecture](#-architecture)
- [Screenshots](#-screenshots)
- [System Requirements](#-system-requirements)
- [Installation](#-installation)
- [AI Configuration](#-ai-configuration)
- [Development Commands](#-development-commands)
- [Project Structure](#-project-structure)
- [Security](#-security)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Known Limitations](#-known-limitations)
- [License](#-license)
- [Contact](#-contact)

---

## 💡 About CODEFREE

Traditional development often requires switching between multiple tools for writing code, managing files, executing commands, debugging, and getting programming assistance.

CODEFREE aims to bring these workflows together.

The application combines a desktop development environment with AI capabilities, allowing developers to work with both cloud-hosted and locally running language models.

### Our Vision

To create an accessible, flexible, and developer-friendly AI development environment where developers can choose their AI provider, manage their projects, and build software efficiently.

---

## 🎯 Why CODEFREE?

CODEFREE focuses on three principles:

**1. Developer Freedom**

Choose between cloud-based AI through Gemini and locally hosted AI through Ollama.

**2. Integrated Development**

Keep your code editor, project files, terminal, and AI assistant within one environment.

**3. Flexible AI Assistance**

Use AI to help understand code, generate solutions, troubleshoot errors, and support development workflows.

---

## ✨ Key Features

### 1. AI-Powered Coding Assistant

Get AI assistance while developing software.

Planned and supported workflows include:

- Generate code from natural-language instructions.
- Explain complex programming concepts.
- Understand existing code.
- Suggest improvements.
- Identify potential bugs.
- Assist with debugging.
- Generate functions and components.
- Help with development tasks.

### 2. AI Agent and Project Understanding

CODEFREE is designed to move beyond a simple AI chatbot.

The agent aims to interact with the active development workspace.

Capabilities include:

- Inspecting project structures.
- Reading source files.
- Searching across project files.
- Creating new files.
- Editing existing files.
- Supporting multi-file changes.
- Helping diagnose project errors.
- Assisting with development workflows.

*Agent capabilities are under active development. Verify the implemented version before relying on individual operations.*

### 3. Multiple AI Providers

Choose the AI provider that suits your requirements.

- Google Gemini API.
- Ollama Local AI.
- Configurable models.
- Provider settings.
- Connection testing.

### 4. Integrated Code Editor

CODEFREE uses the Monaco Editor to provide a modern code-editing experience.

Features include:

- Syntax highlighting.
- Code editing.
- Multiple file tabs.
- Project-based development.
- Programming-language support provided by Monaco.

### 5. Integrated Terminal

The integrated terminal is designed to reduce the need to switch between applications.

Intended capabilities include:

- Execute development commands.
- Run scripts.
- Install dependencies.
- Work with Git.
- Execute Python and Node.js commands.
- View command output and errors.

### 6. Workspace and File Management

Manage your development projects within the IDE.

- Open project folders.
- Browse files and directories.
- Create files and folders.
- Navigate between source files.
- Manage project structure.

---

## 🤖 AI Provider Integration

CODEFREE supports two different AI integration approaches.

### Google Gemini API

\<details> \<summary>Gemini configuration details\</summary>

Use your own Gemini API key to connect CODEFREE with Google's AI models.

Features:

- User-provided API key.
- Configurable model selection.
- Backend API integration.
- Connection testing.
- AI-assisted coding.

**Get an API key:**

[https://aistudio.google.com/](https://aistudio.google.com/)

**Configuration:**

1. Open CODEFREE.
2. Navigate to Settings.
3. Select Gemini.
4. Enter your API key.
5. Select a supported model.
6. Test the connection.

API availability, usage limits, and pricing are determined by Google.

\</details>

### Ollama — Local AI

\<details>
\<summary>Ollama configuration details\</summary>

Ollama allows users to run supported AI models locally.

This provides an alternative to cloud-based AI services.

Features:

- Local AI model integration.
- Custom server URL.
- Installed model discovery.
- Model selection.
- Local inference.

**Official website:**

[https://ollama.com/](https://ollama.com/)

**Default Base URL:**

```text
http://localhost:11434
```

**Configuration:**

1. Install Ollama.
2. Download a compatible model.
3. Start the Ollama server.
4. Open CODEFREE Settings.
5. Select Ollama.
6. Configure the Base URL.
7. Select an installed model.
8. Test the connection.

Example model download:

```bash
ollama pull qwen2.5-coder:3b
```

The available models depend on your system hardware and installed Ollama models.

\</details>

---

## 🖥️ Integrated Development Environment

CODEFREE aims to provide a unified workspace containing:

| Component    | Purpose                                 |
| ------------ | --------------------------------------- |
| Code Editor  | Write and edit source code              |
| Explorer     | Browse project files                    |
| AI Assistant | Get programming assistance              |
| AI Agent     | Perform project-aware development tasks |
| Terminal     | Execute system commands                 |
| Settings     | Configure AI providers and preferences  |
| Workspace    | Manage development projects             |

---

## 🛠️ Technology Stack

CODEFREE is built using modern web and desktop technologies.

| Technology        | Role                              |
| ----------------- | --------------------------------- |
| Electron          | Desktop application framework     |
| React             | Frontend user interface           |
| TypeScript        | Type-safe application development |
| Vite              | Frontend build tooling            |
| Monaco Editor     | Code editing engine               |
| Node.js           | Backend runtime                   |
| Express.js        | Backend API framework             |
| Google Gemini API | Cloud AI integration              |
| Ollama            | Local AI model integration        |
| npm               | Package management                |

---

## 🏗️ Architecture

CODEFREE uses an Electron-based desktop architecture.

```text
                 CODEFREE
                     |
          +----------+----------+
          |                     |
      Frontend              Electron
       React                 Main
          |                     |
      Monaco Editor          IPC Layer
      AI Interface              |
      Explorer                  |
      Terminal                  |
          |                     |
          +----------+----------+
                     |
                 Backend
                  Node.js
                  Express
                     |
             +-------+-------+
             |               |
           Gemini          Ollama
             |               |
         Cloud AI         Local AI
```

The architecture separates the renderer, Electron main process, and backend responsibilities to support secure communication and extensibility.

---

## 📸 Screenshots

Screenshots will be added as the application interface and features are finalized.

Suggested screenshots:

| Screenshot     | Description                     |
| -------------- | ------------------------------- |
| Main Interface | CODEFREE desktop workspace      |
| AI Assistant   | AI coding conversation          |
| Code Editor    | Monaco editor                   |
| Terminal       | Integrated terminal             |
| Settings       | Gemini and Ollama configuration |
| Explorer       | Project file management         |

---

## 💻 System Requirements

### Recommended Environment

| Component        | Recommendation                                  |
| ---------------- | ----------------------------------------------- |
| Operating System | Windows 10/11                                   |
| RAM              | 8 GB minimum recommended                        |
| Storage          | Depends on installed dependencies and AI models |
| Node.js          | Compatible LTS release                          |
| npm              | Compatible with Node.js                         |
| Internet         | Required for Gemini and installation            |

**Note:** Ollama model performance depends heavily on available RAM, CPU, GPU, and model size.

---

## ⚙️ Installation

### Option 1: Clone the Repository

Clone CODEFREE from GitHub:

```bash
git clone https://github.com/SohamDeshpande195-jpg/DevIDE.git
```

Navigate to the project:

```bash
cd DevIDE
```

### Option 2: Install Dependencies

```bash
npm install
```

### Option 3: Start Development

Use the development command configured in `package.json`:

```bash
npm run dev
```

### Option 4: Build the Application

Build the frontend:

```bash
npm run build
```

Compile the Electron application:

```bash
npm run desktop:compile
```

Build the Windows installer:

```bash
npm run dist:win
```

The installer output location depends on the Electron Builder configuration.

---

## 🧪 Development Commands

The following commands are available in the current project configuration.

| Command                     | Description                    |
| --------------------------- | ------------------------------ |
| `npm install`               | Install dependencies           |
| `npm run dev`               | Start development server       |
| `npm run build`             | Build frontend                 |
| `npm run desktop:typecheck` | Type-check Electron TypeScript |
| `npm run desktop:compile`   | Compile Electron and backend   |
| `npm run dist:win`          | Build Windows installer        |

Run commands from the project root directory.

---

## 📁 Project Structure

```text
DevIDE/
│
├── electron/
│   ├── main.ts
│   ├── preload.ts
│   └── ipc.ts
│
├── src/
│   └── Frontend application
│
├── server/
│   └── Backend modules
│
├── shared/
│   └── Shared application code
│
├── vscode-extension/
│   └── Extension-related components
│
├── package.json
├── vite.config.ts
├── electron-builder.yml
├── tsconfig.electron.json
└── README.md
```

*This is a high-level overview; individual files and modules may change during development.*

---

## 🔐 Security

Security is an important consideration for desktop applications that interact with AI providers and local system resources.

CODEFREE aims to follow these principles:

- Keep API keys out of frontend bundles.
- Avoid committing secrets to GitHub.
- Use secure Electron IPC communication.
- Maintain Electron context isolation.
- Validate file paths and workspace operations.
- Restrict potentially dangerous operations.
- Handle API errors and connection failures.
- Use secure configuration for sensitive credentials.

### Important

Never publish your Gemini API key, private credentials, passwords, or `.env` files.

Use environment variables or an appropriate secure credential-storage mechanism.

---

## 🗺️ Roadmap

CODEFREE is under active development.

The following roadmap represents planned improvements, not a claim that every item is already implemented.

### Development Environment

- [x] Electron desktop foundation
- [x] React frontend
- [x] Monaco Editor integration
- [x] Initial backend architecture
- [ ] Improved editor experience
- [ ] Advanced workspace management

### AI Integration

- [ ] Reliable Gemini integration
- [ ] Reliable Ollama integration
- [ ] Dynamic model management
- [ ] Improved AI response streaming
- [ ] Unified provider configuration

### AI Agent

- [ ] Reliable filesystem tool execution
- [ ] Project-wide code understanding
- [ ] Multi-file editing
- [ ] Automated error diagnosis
- [ ] Controlled terminal tool execution
- [ ] Agent task history

### Developer Tools

- [ ] Fully integrated terminal
- [ ] Improved Git integration
- [ ] Debugging tools
- [ ] Automated testing integration
- [ ] Performance optimization

---

## 🤝 Contributing

Contributions, suggestions, bug reports, and feature requests are welcome.

If you want to contribute:

1. Fork the repository.
2. Create a new branch.
3. Implement your changes.
4. Test your changes.
5. Submit a pull request.

Please include a clear explanation of your changes and any relevant screenshots or test results.

---

## 🐛 Reporting Issues

Found a bug or have a suggestion?

Visit the repository's Issues section:

[https://github.com/SohamDeshpande195-jpg/DevIDE/issues](https://github.com/SohamDeshpande195-jpg/DevIDE/issues)

When reporting a bug, include:

- Operating system.
- CODEFREE version.
- Steps to reproduce.
- Expected behavior.
- Actual behavior.
- Error messages or logs, with all secrets removed.

---

## 📜 License

No open-source license has been specified yet.

Until a license is added, all rights are reserved by the copyright holder. Do not assume that the source code is licensed for redistribution or commercial reuse.

---

## 👨‍💻 Developer

**Soham Deshpande**

GitHub: [https://github.com/SohamDeshpande195-jpg](https://github.com/SohamDeshpande195-jpg)

Project Repository: [https://github.com/SohamDeshpande195-jpg/DevIDE](https://github.com/SohamDeshpande195-jpg/DevIDE)

---

## ⭐ Support the Project

If you find CODEFREE interesting, consider:

- Starring the repository.
- Reporting bugs.
- Suggesting improvements.
- Contributing code.
- Sharing the project with other developers.

---

\<div align="center">

### CODEFREE

**Build Smarter. Code Freely.**

An AI-powered development environment built to bring coding and AI assistance together.

\</div>
