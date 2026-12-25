# AI-Powered Desktop Code Editor



An AI-powered desktop development environment designed to make software development faster, smarter, and more accessible through intelligent coding assistance, local AI models, and integrated development tools.

The project combines a modern code editor with AI-powered development workflows, allowing developers to work with their code, manage projects, and interact with AI models in one environment.

## Features

- **AI Coding Assistant:** Get AI-powered coding assistance and programming suggestions.
- **Multiple AI Providers:** Integration with Google Gemini and locally hosted Ollama models.
- **Code Editor:** Monaco Editor with syntax highlighting and code editing capabilities.
- **Project Explorer:** Open and manage project folders and files.
- **Integrated Terminal:** Execute development commands within the application.
- **Workspace Management:** Work with local project files.
- **AI Agent:** Designed to support project-aware coding, file operations, and development workflows.
- **Desktop Application:** Built with Electron for Windows desktop environments.

## AI Integration

The application supports two AI approaches:

### Google Gemini

- Cloud-based AI assistance.
- Code generation and programming support.
- Requires a Google Gemini API key.

### Ollama

- Local AI model integration.
- Supports locally installed coding models.
- Designed for developers who prefer running AI models on their own machines.
- Requires Ollama and a compatible model.

## Technology Stack

| Technology        | Purpose                 |
| ----------------- | ----------------------- |
| React             | User interface          |
| TypeScript        | Application development |
| Electron          | Desktop application     |
| Vite              | Build tooling           |
| Monaco Editor     | Code editor             |
| Node.js           | Backend runtime         |
| Express.js        | Backend API             |
| Google Gemini API | Cloud AI integration    |
| Ollama            | Local AI integration    |

## Getting Started

### Prerequisites

- Node.js and npm
- Git
- Windows
- Ollama (optional, for local AI models)
- Gemini API key (optional, for Gemini integration)

### Installation

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
```

Navigate to the project directory:

```bash
cd YOUR_REPOSITORY
```

Install dependencies:

```bash
npm install
```

### Run in Development

```bash
npm run desktop:dev
```

### Build the Application

```bash
npm run build
```

Compile the desktop components:

```bash
npm run desktop:compile
```

Generate the Windows installer:

```bash
npm run dist:win
```

## AI Configuration

### Gemini

1. Obtain an API key from Google AI Studio.
2. Open application settings.
3. Configure the Gemini provider and API key.
4. Select an available model.

### Ollama

1. Install Ollama from [https://ollama.com/](https://ollama.com/).
2. Download a compatible coding model:

```bash
ollama pull qwen2.5-coder:1.5b
```

3. Start Ollama.
4. Configure the provider URL:

```text
http://localhost:11434
```

5. Select the installed model in application settings.

## Project Structure

```text
.
├── electron/          # Electron main and preload processes
├── server/            # Backend services
├── shared/            # Shared application code
├── src/               # Frontend application
├── vscode-extension/  # Extension-related code
├── dist-electron/     # Compiled desktop components
├── server.ts           # Backend entry point
├── package.json
└── electron-builder.yml
```

## Security

- API credentials should never be committed to the repository.
- Use environment variables or secure application storage.
- Keep local configuration and sensitive files out of Git.
- Review `.gitignore` before publishing changes.
- Never publish private API keys or tokens.

## Project Status

This project is actively under development.

Features, integrations, and AI agent capabilities are being developed and tested. Some functionality may be incomplete or subject to change.

## Roadmap

- [ ] Reliable AI-powered file creation and editing.
- [ ] Multi-file AI coding workflows.
- [ ] Improved project understanding.
- [ ] AI-assisted debugging and error resolution.
- [ ] Automated testing and code verification.
- [ ] Improved Gemini and Ollama integration.
- [ ] Git integration improvements.
- [ ] Advanced AI agent workflows.
- [ ] Performance and stability improvements.

## Contributing

Contributions, suggestions, bug reports, and feature requests are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your implementation.
5. Submit a pull request.

## License

all rights remain reserved by default.
