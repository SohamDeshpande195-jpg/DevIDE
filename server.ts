import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { z } from 'zod';
import { workspaceService } from './server/workspaceService.ts';
import { localTerminal } from './server/localTerminalService.ts';
import { localGit } from './server/localGitService.ts';
import { contextEngine } from './server/contextEngine.ts';
import { listAllModels, getProvider, ollamaProviderInstance } from './server/providers/index.ts';
import {
  isLoopbackAddress,
  ollamaAccessContext,
  validateOllamaEndpoint,
} from './server/providers/ollamaProvider.ts';
import {
  hasGeminiApiKey,
  refreshGeminiModels,
  setRuntimeGeminiApiKey,
  testGeminiConnection,
} from './server/providers/geminiProvider.ts';
import { runAutonomousAgent, cancelAgentRun, resolveAgentApproval, resolveProposalApproval } from './server/agentOrchestrator.ts';
import { generateProjectPlan } from './server/plannerService.ts';
import type { ActiveEditorContext, ProviderId } from './shared/types.ts';

const app = express();
const configuredPort = process.env.PORT;
const PORT = configuredPort ? Number(configuredPort) : 3000;
const HOST = process.env.DEVPILOT_HOST || '0.0.0.0';

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({ ok: true, service: 'devpilot-backend' });
});

// Determine whether the HTTP request originated strictly from the local loopback machine
// without passing through an external reverse proxy.
function isLocalRequest(req: express.Request): boolean {
  if (!isLoopbackAddress(req.socket.remoteAddress)) {
    return false;
  }
  if (req.headers['sec-fetch-site']?.toLowerCase() === 'cross-site') {
    return false;
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).hostname.replace(/^\[|\]$/g, '');
      if (!isLoopbackAddress(originHost)) return false;
    } catch {
      return false;
    }
  }
  if (req.headers.via || req.headers.forwarded) {
    return false;
  }
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    const raw = Array.isArray(xff) ? xff.join(',') : xff;
    const hops = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length === 0 || !hops.every((ip) => isLoopbackAddress(ip))) {
      return false;
    }
  }
  const xRealIp = req.headers['x-real-ip'];
  if (xRealIp) {
    const raw = Array.isArray(xRealIp) ? xRealIp[0] : xRealIp;
    if (!isLoopbackAddress(raw)) return false;
  }
  const xfh = req.headers['x-forwarded-host'];
  if (xfh) {
    const raw = (Array.isArray(xfh) ? xfh[0] : xfh).split(',')[0].trim();
    const hostOnly = raw.startsWith('[') ? raw.slice(1, raw.indexOf(']')) : raw.split(':')[0];
    if (!isLoopbackAddress(hostOnly)) return false;
  }
  const hostHeader = req.headers.host;
  if (hostHeader) {
    const hostOnly = hostHeader.startsWith('[')
      ? hostHeader.slice(1, hostHeader.indexOf(']'))
      : hostHeader.split(':')[0];
    if (!isLoopbackAddress(hostOnly)) return false;
  }
  return true;
}

app.use('/api', (req, _res, next) => {
  ollamaAccessContext.run({ isLocalCaller: isLocalRequest(req) }, next);
});

app.use('/api', (req, res, next) => {
  if (workspaceService.getLocalAdapter() && !isLocalRequest(req)) {
    return res.status(403).json({
      error: 'The active local workspace is available only to requests from CODEFREE on this computer.',
    });
  }
  next();
});

// Helper for safe error responses
function sendError(res: express.Response, err: unknown, status = 400): void {
  const message = err instanceof Error ? err.message : String(err);
  res.status(status).json({ error: message });
}

// Guard helper ensuring remote callers cannot touch local filesystem, shell, or localhost Ollama
function requireLocalCaller(req: express.Request, res: express.Response): boolean {
  if (!isLocalRequest(req)) {
    res.status(403).json({
      error:
        'Local desktop operations (local folders, PowerShell/shell terminal, localhost Ollama) are blocked for remote browser requests. Run CODEFREE locally or use the Electron Windows desktop app.',
    });
    return false;
  }
  return true;
}

// ---------- Workspace & State ----------
app.get('/api/bootstrap', async (req, res) => {
  try {
    if (hasGeminiApiKey()) {
      await refreshGeminiModels().catch(() => undefined);
    }
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    const entries = adapter.listFiles('', { includeIgnored: true, forAI: false });
    const gitStatus = adapter.getGitStatus();
    const localAdapter = workspaceService.getLocalAdapter();
    const gitCommits = localAdapter ? localAdapter.getGitCommits() : state.gitCommits;
    const diagnostics = workspaceService.getDiagnostics();
    const rootPath = workspaceService.getRootPath();
    res.json({
      workspaceMode: workspaceService.getMode(),
      workspaceRoot: rootPath,
      recentWorkspaces: workspaceService.getRecentWorkspaces(),
      lastWorkspacePath: workspaceService.getLastWorkspacePath(),
      gitInstalled: localGit.isGitInstalled(),
      projectName: state.projectName,
      entries,
      gitStatus,
      gitCommits,
      headCommitId: state.headCommitId,
      changeHistory: state.changeHistory,
      conversations: state.conversations,
      plans: state.plans,
      pendingProposals: state.pendingProposals.filter((p) => p.status === 'pending'),
      auditLogs: state.auditLogs.slice(-100).reverse(),
      lastTestRun: state.lastTestRun,
      diagnostics,
      providerConfig: state.providerConfig,
      safetySettings: state.safetySettings,
      editorSettings: state.editorSettings ?? {
        theme: 'dark',
        fontSize: 13,
        wordWrap: 'off',
        tabSize: 2,
        minimap: false,
      },
      models: listAllModels(),
      geminiConfigured: hasGeminiApiKey(),
      ollamaIsLocal: isLocalRequest(req),
      terminalSessions: localAdapter ? localTerminal.listSessions() : [],
    });
  } catch (err) {
    sendError(res, err, 500);
  }
});

app.post('/api/workspace/open', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  try {
    const schema = z.object({ folderPath: z.string().min(1) });
    const { folderPath } = schema.parse(req.body);
    const info = workspaceService.openLocalFolder(folderPath);
    res.json(info);
  } catch (err) {
    sendError(res, err, 400);
  }
});

app.post('/api/workspace/close', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  workspaceService.closeLocalFolder();
  res.json({ ok: true, mode: workspaceService.getMode() });
});

app.get('/api/workspace/changes', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  res.json(workspaceService.consumeExternalChanges());
});

app.get('/api/files', (req, res) => {
  try {
    const dir = typeof req.query.dir === 'string' ? req.query.dir : '';
    const entries = workspaceService.getAdapter().listFiles(dir, { includeIgnored: true, forAI: false });
    res.json({ entries });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/files/search', (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const local = workspaceService.getLocalAdapter();
    if (local) {
      return res.json({ files: local.searchFiles(q, false) });
    }
    const lower = q.toLowerCase();
    const files = workspaceService
      .getAdapter()
      .listFiles('', { includeIgnored: false, forAI: false })
      .filter((e) => e.type === 'file' && (!lower || e.path.toLowerCase().includes(lower)));
    res.json({ files });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/files/read', (req, res) => {
  try {
    const filePath = typeof req.query.path === 'string' ? req.query.path : '';
    if (!filePath) return res.status(400).json({ error: 'path query parameter is required' });
    const adapter = workspaceService.getAdapter();
    const content = adapter.readFile(filePath, { forAI: false });
    const norm = adapter.normalizePath(filePath);
    res.json({
      path: norm,
      content,
      protected: adapter.isSecretPath(norm),
    });
  } catch (err) {
    sendError(res, err, 404);
  }
});

app.post('/api/files/write', (req, res) => {
  try {
    const schema = z.object({
      path: z.string().min(1),
      content: z.string(),
      summary: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const entry = adapter.writeFile(parsed.path, parsed.content, 'user', parsed.summary);
    res.json({ entry, diagnostics: workspaceService.getDiagnostics(parsed.path), gitStatus: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/files/rename', (req, res) => {
  try {
    const schema = z.object({
      oldPath: z.string().min(1),
      newPath: z.string().min(1),
    });
    const parsed = schema.parse(req.body);
    const local = workspaceService.getLocalAdapter();
    if (local) {
      const entry = local.renameEntry(parsed.oldPath, parsed.newPath, 'user');
      return res.json({ entry, entries: local.listFiles('', { includeIgnored: true, forAI: false }), gitStatus: local.getGitStatus() });
    }
    const adapter = workspaceService.getAdapter();
    const content = adapter.readFile(parsed.oldPath, { forAI: false });
    adapter.writeFile(parsed.newPath, content, 'user', `Renamed ${parsed.oldPath} to ${parsed.newPath}`);
    adapter.deleteFile(parsed.oldPath, 'user');
    res.json({ ok: true, entries: adapter.listFiles('', { includeIgnored: true, forAI: false }), gitStatus: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/files/mkdir', (req, res) => {
  try {
    const schema = z.object({ path: z.string().min(1) });
    const parsed = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    adapter.createDirectory(parsed.path, 'user');
    res.json({ ok: true, entries: adapter.listFiles('', { includeIgnored: true, forAI: false }) });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/files', (req, res) => {
  try {
    const filePath = typeof req.query.path === 'string' ? req.query.path : '';
    if (!filePath) return res.status(400).json({ error: 'path query parameter is required' });
    const adapter = workspaceService.getAdapter();
    const entry = adapter.deleteFile(filePath, 'user');
    res.json({ entry, entries: adapter.listFiles('', { includeIgnored: true, forAI: false }), gitStatus: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/search', (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const caseSensitive = req.query.caseSensitive === 'true';
    const regex = req.query.regex === 'true';
    const matches = workspaceService.getAdapter().searchCode(q, { caseSensitive, regex, forAI: false });
    res.json({ matches });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/context/summary', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const activeFile = typeof req.query.activeFile === 'string' ? req.query.activeFile : undefined;
    const summary = await contextEngine.buildSummary(q, activeFile);
    res.json({ summary });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/workspace/reset', (_req, res) => {
  try {
    const fresh = workspaceService.getAdapter().resetWorkspace();
    res.json({ ok: true, projectName: fresh.projectName });
  } catch (err) {
    sendError(res, err, 500);
  }
});

// ---------- Proposals (Multi-file diffs outside live agent pause) ----------
app.post('/api/proposals/create', (req, res) => {
  try {
    const schema = z.object({
      path: z.string().min(1),
      content: z.string(),
      reason: z.string().optional().default('Proposed from chat assistant'),
    });
    const parsed = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const norm = adapter.normalizePath(parsed.path);
    const state = adapter.getState();
    let before: string | null = null;
    try {
      before = adapter.readFile(norm, { forAI: false });
    } catch {
      before = null;
    }
    const proposal = {
      id: `prop-${crypto.randomUUID().slice(0, 8)}`,
      path: norm,
      action: before === null ? ('create' as const) : ('modify' as const),
      beforeContent: before,
      afterContent: parsed.content,
      unifiedDiff: adapter.createUnifiedDiff(norm, before, parsed.content),
      reason: parsed.reason,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    state.pendingProposals = [
      ...state.pendingProposals.filter((p) => !(p.path === norm && p.status === 'pending')),
      proposal,
    ];
    adapter.saveState(state);
    res.json({ proposal });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/proposals/:id/resolve', (req, res) => {
  try {
    const schema = z.object({ accept: z.boolean() });
    const { accept } = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    const prop = state.pendingProposals.find((p) => p.id === req.params.id);
    if (!prop) return res.status(404).json({ error: 'Proposal not found' });

    const resumedAgent = resolveProposalApproval(prop.id, accept);
    if (resumedAgent) {
      return res.json({ ok: true, resumedAgent: true, proposal: { ...prop, status: accept ? 'accepted' : 'rejected' } });
    }

    if (accept) {
      if (prop.action === 'delete') {
        adapter.deleteFile(prop.path, 'agent', prop.reason);
      } else if (prop.action === 'create_directory') {
        adapter.createDirectory(prop.path, 'agent');
      } else if (prop.afterContent !== null) {
        adapter.writeFile(prop.path, prop.afterContent, 'agent', prop.reason);
      }
      prop.status = 'accepted';
      adapter.addAuditLog('user', 'proposal.accept', prop.path, 'approved', prop.reason);
    } else {
      prop.status = 'rejected';
      adapter.addAuditLog('user', 'proposal.reject', prop.path, 'rejected', prop.reason);
    }
    const nextState = adapter.getState();
    const target = nextState.pendingProposals.find((p) => p.id === prop.id);
    if (target) target.status = prop.status;
    adapter.saveState(nextState);

    res.json({ ok: true, proposal: prop, gitStatus: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/history/:id/undo', (req, res) => {
  try {
    const adapter = workspaceService.getAdapter();
    adapter.undoChange(req.params.id);
    res.json({ ok: true, gitStatus: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------- Git Integration ----------
app.get('/api/git/status', (_req, res) => {
  try {
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    const localAdapter = workspaceService.getLocalAdapter();
    res.json({
      status: adapter.getGitStatus(),
      commits: localAdapter ? localAdapter.getGitCommits() : state.gitCommits,
      headCommitId: state.headCommitId,
      diff: adapter.getGitDiff(),
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/git/diff', (req, res) => {
  try {
    const adapter = workspaceService.getAdapter();
    const filePath = typeof req.query.path === 'string' ? req.query.path : undefined;
    if (filePath) {
      res.json(adapter.getFileDiffAgainstHead(filePath));
    } else {
      res.json({ diff: adapter.getGitDiff() });
    }
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/git/commit', (req, res) => {
  try {
    const schema = z.object({ message: z.string().min(1) });
    const { message } = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const commit = adapter.commitSnapshot(message);
    const localAdapter = workspaceService.getLocalAdapter();
    res.json({
      commit,
      status: adapter.getGitStatus(),
      commits: localAdapter ? localAdapter.getGitCommits() : adapter.getState().gitCommits,
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/git/revert', (req, res) => {
  try {
    const schema = z.object({ path: z.string().min(1) });
    const { path: filePath } = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    adapter.revertFile(filePath);
    res.json({ ok: true, status: adapter.getGitStatus() });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------- Diagnostics, Tests, Real Streaming Terminal & Debug ----------
app.get('/api/diagnostics', (req, res) => {
  try {
    const filePath = typeof req.query.path === 'string' ? req.query.path : undefined;
    res.json({ diagnostics: workspaceService.getDiagnostics(filePath) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/tests/run', async (req, res) => {
  try {
    const file = typeof req.body?.file === 'string' ? req.body.file : undefined;
    const report = await workspaceService.runTests(file);
    res.json({ report });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/terminal/sessions', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  res.json({ sessions: localTerminal.listSessions() });
});

app.post('/api/terminal/sessions', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  try {
    const root = workspaceService.getRootPath();
    if (!root) {
      return res.status(400).json({ error: 'Open a local project folder first to start a PowerShell/shell session.' });
    }
    const schema = z.object({
      name: z.string().trim().max(100).optional(),
      shell: z.enum(['powershell.exe', 'pwsh.exe', 'cmd.exe']).optional(),
    });
    const parsed = schema.parse(req.body ?? {});
    const session = localTerminal.createSession(root, parsed.name, parsed.shell);
    res.json({ session });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/terminal/sessions/:id', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  const closed = localTerminal.closeSession(req.params.id);
  res.json({ closed });
});

app.post('/api/terminal/sessions/:id/kill', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  const killed = localTerminal.killRunning(req.params.id);
  res.json({ killed });
});

app.post('/api/terminal/sessions/:id/input', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  try {
    const schema = z.object({ input: z.string().max(4096) });
    const { input } = schema.parse(req.body);
    localTerminal.writeInput(req.params.id, input);
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 400);
  }
});

app.post('/api/terminal/sessions/:id/exec', async (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  const schema = z.object({ command: z.string() });
  let parsed: z.infer<typeof schema>;
  try {
    parsed = schema.parse(req.body);
  } catch (err) {
    return sendError(res, err);
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  const abortController = new AbortController();
  res.on('close', () => {
    if (res.writableEnded) return;
    abortController.abort();
  });

  try {
    const result = await localTerminal.executeCommand(req.params.id, parsed.command, {
      signal: abortController.signal,
      stream: {
        onStdout: (chunk) => sendEvent({ type: 'stdout', chunk }),
        onStderr: (chunk) => sendEvent({ type: 'stderr', chunk }),
      },
    });
    sendEvent({ type: 'done', result });
  } catch (err) {
    sendEvent({ type: 'error', error: err instanceof Error ? err.message : String(err) });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

app.post('/api/terminal/run', async (req, res) => {
  try {
    const schema = z.object({ command: z.string() });
    const { command } = schema.parse(req.body);
    if (workspaceService.getMode() === 'local' && !requireLocalCaller(req, res)) return;
    const result = await workspaceService.runTerminalCommand(command);
    res.json({ result });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/debug/eval', (req, res) => {
  try {
    const schema = z.object({
      expression: z.string().min(1),
      targetFile: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const result = workspaceService.getExecution().evaluateDebugExpression(parsed.expression, parsed.targetFile);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// ---------- Conversations ----------
app.post('/api/conversations', (req, res) => {
  try {
    const schema = z.object({
      title: z.string().optional().default('New conversation'),
      mode: z.enum(['chat', 'agent', 'plan']).optional().default('agent'),
    });
    const parsed = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    const now = new Date().toISOString();
    const conv = {
      id: `conv-${crypto.randomUUID().slice(0, 8)}`,
      title: parsed.title,
      mode: parsed.mode,
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    state.conversations.unshift(conv);
    adapter.saveState(state);
    res.json({ conversation: conv });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------- Streaming AI Chat ----------
app.post('/api/ai/chat', async (req, res) => {
  const schema = z.object({
    conversationId: z.string().min(1),
    prompt: z.string().min(1),
    provider: z.enum(['gemini', 'ollama']).optional(),
    model: z.string().optional(),
    editorContext: z.any().optional(),
  });

  let parsed: z.infer<typeof schema>;
  try {
    parsed = schema.parse(req.body);
  } catch (err) {
    return sendError(res, err);
  }

  const adapter = workspaceService.getAdapter();
  const state = adapter.getState();
  const providerId: ProviderId = parsed.provider ?? state.providerConfig.provider;
  const model = parsed.model ?? (providerId === 'gemini' ? state.providerConfig.model : state.providerConfig.ollamaModel);
  const editorCtx = parsed.editorContext as ActiveEditorContext | undefined;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const abortController = new AbortController();
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) res.write(': keepalive\n\n');
  }, 10000);
  res.on('close', () => {
    if (res.writableEnded) return;
    clearInterval(heartbeat);
    abortController.abort();
  });

  try {
    const provider = getProvider(providerId);
    const ctxParts: string[] = [];

    if (editorCtx?.includeProjectSummary !== false) {
      const summary = await contextEngine.buildSummary(parsed.prompt, editorCtx?.activeFile, 4);
      ctxParts.push(contextEngine.formatForPrompt(summary));
    }
    if (editorCtx?.includeActiveFile && editorCtx.activeFile) {
      try {
        const content = adapter.readFile(editorCtx.activeFile, { forAI: true });
        ctxParts.push(`\nActive file (${editorCtx.activeFile}):\n\`\`\`\n${content.slice(0, 6000)}\n\`\`\``);
      } catch {
        // secret file safely skipped
      }
    }
    if (editorCtx?.includeSelection && editorCtx.selection?.text) {
      ctxParts.push(
        `\nSelected code (lines ${editorCtx.selection.startLine}-${editorCtx.selection.endLine}):\n\`\`\`\n${editorCtx.selection.text.slice(0, 3000)}\n\`\`\``
      );
    }
    if (editorCtx?.includeDiagnostics) {
      const diags = workspaceService.getDiagnostics();
      if (diags.length > 0) {
        ctxParts.push(
          `\nDiagnostics (${diags.length}):\n${diags.map((d) => `- [${d.severity}] ${d.path}:${d.line} ${d.message}`).join('\n')}`
        );
      }
    }

    const conv = state.conversations.find((c) => c.id === parsed.conversationId);
    const historyMessages = (conv?.messages ?? [])
      .filter((m): m is typeof m & { role: 'user' | 'assistant' } => m.role === 'user' || m.role === 'assistant')
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    const systemInstruction = [
      'You are CODEFREE, a senior software engineer integrated into a coding IDE.',
      'Provide concise, accurate, code-aware guidance. When proposing code changes to a specific file, use fenced code blocks with the language and optionally the file path in the first comment line.',
      'Never expose or request secret files (.env, private keys, API keys).',
      '',
      ctxParts.join('\n'),
    ].join('\n');

    const { fullText } = await provider.streamChat({
      model,
      systemInstruction,
      messages: [...historyMessages, { role: 'user', content: parsed.prompt }],
      signal: abortController.signal,
      onTextDelta: (delta) => sendEvent({ type: 'delta', delta }),
    });

    const latest = adapter.getState();
    const targetConv = latest.conversations.find((c) => c.id === parsed.conversationId);
    if (targetConv) {
      targetConv.messages.push({
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        role: 'user',
        content: parsed.prompt,
        timestamp: new Date().toISOString(),
        mode: 'chat',
      });
      targetConv.messages.push({
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        role: 'assistant',
        content: fullText,
        timestamp: new Date().toISOString(),
        mode: 'chat',
        model,
        provider: providerId,
      });
      if (targetConv.title === 'Workspace session' || targetConv.title === 'New conversation') {
        targetConv.title = parsed.prompt.slice(0, 42) + (parsed.prompt.length > 42 ? '…' : '');
      }
      targetConv.updatedAt = new Date().toISOString();
      adapter.saveState(latest);
    }

    sendEvent({ type: 'done', fullText });
    clearInterval(heartbeat);
    res.end();
  } catch (err) {
    sendEvent({ type: 'error', error: err instanceof Error ? err.message : String(err) });
    clearInterval(heartbeat);
    res.end();
  }
});

// ---------- Autonomous Agent Mode (SSE + Approvals + Cancel) ----------
app.post('/api/agent/run', async (req, res) => {
  const schema = z.object({
    conversationId: z.string().min(1),
    prompt: z.string().min(1),
    provider: z.enum(['gemini', 'ollama']).optional(),
    model: z.string().optional(),
    maxIterations: z.number().int().min(1).max(20).optional(),
    approvalMode: z.enum(['ask_mutations', 'ask_all', 'auto_safe']).optional(),
    editorContext: z.any().optional(),
  });

  let parsed: z.infer<typeof schema>;
  try {
    parsed = schema.parse(req.body);
  } catch (err) {
    return sendError(res, err);
  }

  const state = workspaceService.getAdapter().getState();
  const providerId: ProviderId = parsed.provider ?? state.providerConfig.provider;
  const model = parsed.model ?? (providerId === 'gemini' ? state.providerConfig.model : state.providerConfig.ollamaModel);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let closed = false;
  const heartbeat = setInterval(() => {
    if (!closed && !res.writableEnded) res.write(': keepalive\n\n');
  }, 10000);
  res.on('close', () => {
    if (res.writableEnded) return;
    closed = true;
    clearInterval(heartbeat);
  });

  await runAutonomousAgent({
    conversationId: parsed.conversationId,
    prompt: parsed.prompt,
    providerId,
    model,
    maxIterations: parsed.maxIterations,
    approvalMode: parsed.approvalMode,
    editorContext: parsed.editorContext as ActiveEditorContext | undefined,
    emit: (event) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    },
  });

  clearInterval(heartbeat);
  if (!closed) res.end();
});

app.post('/api/agent/runs/:runId/approve', (req, res) => {
  try {
    const schema = z.object({
      toolCallId: z.string().min(1),
      approved: z.boolean(),
      note: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const ok = resolveAgentApproval(req.params.runId, parsed.toolCallId, parsed.approved, parsed.note);
    if (!ok) return res.status(404).json({ error: 'Pending approval not found or run already ended.' });
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/agent/runs/:runId/cancel', (req, res) => {
  const cancelled = cancelAgentRun(req.params.runId);
  res.json({ cancelled });
});

// ---------- Project Planning (Kiro-inspired) ----------
app.post('/api/plans/generate', async (req, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(1),
      provider: z.enum(['gemini', 'ollama']).optional(),
      model: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const state = workspaceService.getAdapter().getState();
    const providerId: ProviderId = parsed.provider ?? state.providerConfig.provider;
    const model = parsed.model ?? (providerId === 'gemini' ? state.providerConfig.model : state.providerConfig.ollamaModel);
    const plan = await generateProjectPlan(parsed.prompt, providerId, model);
    res.json({ plan });
  } catch (err) {
    sendError(res, err, 500);
  }
});

app.patch('/api/plans/:planId', (req, res) => {
  try {
    const schema = z.object({
      status: z.enum(['draft', 'approved', 'implementing', 'completed']).optional(),
      taskId: z.string().optional(),
      taskStatus: z.enum(['pending', 'in_progress', 'done']).optional(),
    });
    const parsed = schema.parse(req.body);
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    const plan = state.plans.find((p) => p.id === req.params.planId);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    if (parsed.status) plan.status = parsed.status;
    if (parsed.taskId && parsed.taskStatus) {
      const task = plan.tasks.find((t) => t.id === parsed.taskId);
      if (task) task.status = parsed.taskStatus;
    }
    plan.updatedAt = new Date().toISOString();
    adapter.saveState(state);
    res.json({ plan });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/plans/:planId', (req, res) => {
  const adapter = workspaceService.getAdapter();
  const state = adapter.getState();
  state.plans = state.plans.filter((p) => p.id !== req.params.planId);
  adapter.saveState(state);
  res.json({ ok: true });
});

// ---------- Ollama Local Provider (Protected) ----------
app.post('/api/gemini/key', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  try {
    const schema = z.object({ apiKey: z.string().trim().min(10).max(512) });
    const { apiKey } = schema.parse(req.body);
    setRuntimeGeminiApiKey(apiKey);
    res.json({ configured: hasGeminiApiKey() });
  } catch (err) {
    sendError(res, err, 400);
  }
});

app.delete('/api/gemini/key', (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  setRuntimeGeminiApiKey(null);
  res.json({ configured: hasGeminiApiKey() });
});

app.post('/api/gemini/test', async (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  const result = await testGeminiConnection();
  res.json({ connection: result, models: listAllModels() });
});

app.post('/api/ollama/test', async (req, res) => {
  try {
    const schema = z.object({
      baseUrl: z.string().trim().min(1).optional(),
    });
    const parsed = schema.parse(req.body ?? {});
    const isLocal = isLocalRequest(req);
    const connection = await ollamaProviderInstance.testConnection(parsed.baseUrl, isLocal);
    const statusCode =
      connection.status === 'blocked_remote'
        ? 403
        : connection.status === 'invalid_url'
          ? 400
          : 200;
    res.status(statusCode).json({
      connection,
      models: listAllModels(),
    });
  } catch (err) {
    sendError(res, err, 400);
  }
});

app.get('/api/ollama/models', async (req, res) => {
  try {
    const baseUrl =
      typeof req.query.baseUrl === 'string' && req.query.baseUrl.trim()
        ? req.query.baseUrl.trim()
        : undefined;
    const isLocal = isLocalRequest(req);
    const connection = await ollamaProviderInstance.testConnection(baseUrl, isLocal);
    if (!connection.reachable) {
      const statusCode =
        connection.status === 'blocked_remote'
          ? 403
          : connection.status === 'invalid_url'
            ? 400
            : 502;
      return res.status(statusCode).json({
        error: connection.error || 'Could not reach Ollama server.',
        connection,
        models: [],
        allModels: listAllModels(),
      });
    }
    res.json({
      models: connection.models,
      allModels: listAllModels(),
      connection,
    });
  } catch (err) {
    sendError(res, err, 500);
  }
});

app.post('/api/ollama/check', async (req, res) => {
  try {
    const schema = z.object({
      model: z.string().min(1),
      baseUrl: z.string().optional(),
    });
    const parsed = schema.parse(req.body ?? {});
    const result = await ollamaProviderInstance.checkModelAvailable(
      parsed.model,
      parsed.baseUrl,
      isLocalRequest(req)
    );
    const code =
      result.status.status === 'blocked_remote'
        ? 403
        : result.status.status === 'invalid_url'
          ? 400
          : 200;
    res.status(code).json(result);
  } catch (err) {
    sendError(res, err, 400);
  }
});

app.post('/api/ollama/pull', async (req, res) => {
  if (!requireLocalCaller(req, res)) return;
  const schema = z.object({
    model: z.string().min(1),
    baseUrl: z.string().optional(),
    confirmed: z.literal(true),
  });
  let parsed: z.infer<typeof schema>;
  try {
    parsed = schema.parse(req.body);
  } catch {
    return res.status(400).json({ error: 'Explicit user confirmation (confirmed: true) and model name are required before downloading.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    await ollamaProviderInstance.pullModel(parsed.model, {
      baseUrl: parsed.baseUrl,
      isLocalCaller: true,
      signal: abortController.signal,
      onProgress: (ev) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify({ type: 'progress', ...ev })}\n\n`);
      },
    });
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'done', models: listAllModels() })}\n\n`);
    }
  } catch (err) {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : String(err) })}\n\n`);
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// ---------- Settings & Providers ----------
app.patch('/api/settings', (req, res) => {
  try {
    const adapter = workspaceService.getAdapter();
    const state = adapter.getState();
    if (req.body?.providerConfig) {
      const pc = req.body.providerConfig;
      let nextOllamaUrl = state.providerConfig.ollamaBaseUrl;
      if (typeof pc.ollamaBaseUrl === 'string' && pc.ollamaBaseUrl.trim()) {
        const candidate = pc.ollamaBaseUrl.trim();
        const urlCheck = validateOllamaEndpoint(candidate, { isLocalCaller: true });
        if (!urlCheck.ok) {
          return res.status(400).json({ error: urlCheck.error });
        }
        nextOllamaUrl = urlCheck.url.origin;
      }
      state.providerConfig = {
        provider: pc.provider === 'ollama' ? 'ollama' : 'gemini',
        model: typeof pc.model === 'string' && pc.model.trim() ? pc.model.trim() : state.providerConfig.model,
        ollamaBaseUrl: nextOllamaUrl,
        ollamaModel: typeof pc.ollamaModel === 'string' && pc.ollamaModel.trim() ? pc.ollamaModel.trim() : state.providerConfig.ollamaModel,
        ollamaContextWindow:
          typeof pc.ollamaContextWindow === 'number'
            ? Math.min(Math.max(Math.round(pc.ollamaContextWindow), 1024), 131072)
            : state.providerConfig.ollamaContextWindow ?? 8192,
      };
    }
    if (req.body?.safetySettings) {
      const ss = req.body.safetySettings;
      if (ss.permissions && typeof ss.permissions === 'object') {
        state.safetySettings.permissions = { ...state.safetySettings.permissions, ...ss.permissions };
      }
      if (typeof ss.maxAgentIterations === 'number') {
        state.safetySettings.maxAgentIterations = Math.min(Math.max(Math.round(ss.maxAgentIterations), 1), 20);
      }
      if (typeof ss.respectGitignore === 'boolean') {
        state.safetySettings.respectGitignore = ss.respectGitignore;
      }
      if (typeof ss.blockSecretFiles === 'boolean') {
        state.safetySettings.blockSecretFiles = ss.blockSecretFiles;
      }
    }
    if (req.body?.editorSettings) {
      const es = req.body.editorSettings;
      state.editorSettings = {
        theme: es.theme === 'light' ? 'light' : es.theme === 'dark' ? 'dark' : (state.editorSettings?.theme ?? 'dark'),
        fontSize:
          typeof es.fontSize === 'number'
            ? Math.min(Math.max(Math.round(es.fontSize), 11), 22)
            : (state.editorSettings?.fontSize ?? 13),
        wordWrap: es.wordWrap === 'on' ? 'on' : es.wordWrap === 'off' ? 'off' : (state.editorSettings?.wordWrap ?? 'off'),
        tabSize: es.tabSize === 4 ? 4 : es.tabSize === 2 ? 2 : (state.editorSettings?.tabSize ?? 2),
        minimap: typeof es.minimap === 'boolean' ? es.minimap : (state.editorSettings?.minimap ?? false),
      };
    }
    adapter.saveState(state);
    adapter.addAuditLog('user', 'settings.updated', 'workspace', 'completed');
    res.json({
      providerConfig: state.providerConfig,
      safetySettings: state.safetySettings,
      editorSettings: state.editorSettings,
      models: listAllModels(),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------- Mount Vite in Dev / Static Dist in Prod ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.DEVPILOT_DIST_DIR || path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, HOST, () => {
    const address = server.address();
    const listeningPort = address && typeof address !== 'string' ? address.port : PORT;
    console.log(`CODEFREE server listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${listeningPort}`);
    if (typeof process.send === 'function') {
      process.send({ type: 'server-ready', port: listeningPort });
    }
  });

  const shutdown = () => {
    localTerminal.killAll();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start CODEFREE server:', err);
  process.exit(1);
});
