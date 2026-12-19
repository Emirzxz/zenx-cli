#!/usr/bin/env node
import { loadConfig, saveConfig, DEFAULT_MODEL } from './core/config.js';
import { Session } from './core/session.js';
import { ZenxClient } from './core/client.js';
import { showHelp } from './commands/help.js';
import { showModels } from './commands/model.js';
import { showHistory } from './commands/history.js';
import { showUsage } from './commands/usage.js';
import { banner, createInterface, spinner, readSecret } from './ui/terminal.js';
import { createMarkdownStream } from './ui/markdown.js';
import { logger } from './utils/logger.js';
import { friendlyError } from './utils/errors.js';
import { ProjectFilesystem } from './agent/filesystem.js';
import { executeCommand } from './agent/executor.js';
import { AGENT_SYSTEM_PROMPT } from './agent/planner.js';

async function main() {
  const config = await loadConfig();
  if (process.argv.includes('--set-key')) {
    const key = await readSecret();
    if (!key) throw new Error('No key entered; configuration was not changed.');
    const file = await saveConfig({ apiKey: key });
    logger.success(`API key saved securely in ${file}`);
    return;
  }
  const session = new Session(config.model || DEFAULT_MODEL);
  const client = new ZenxClient(config);
  const agentMode = process.argv.includes('--agent');
  const project = agentMode ? new ProjectFilesystem(process.cwd()) : null;
  if (process.argv.includes('--help') || process.argv.includes('-h')) { showHelp(agentMode); return; }
  if (process.argv.includes('--version') || process.argv.includes('-v')) { console.log('ZENX CLI v1.0.0'); return; }
  banner(session.model, Boolean(config.apiKey));
  if (!config.apiKey) logger.warn('Set BANSOS_API_KEY or use `zenx --set-key` to store it securely.');
  if (agentMode) logger.info(`Agent mode enabled for ${project.root}. File and command actions require confirmation.\n`);
  const rl = createInterface();
  let pendingApproval = null;
  let consumedApprovalInput = false;
  rl.on('line', (line) => {
    if (pendingApproval) {
      const resolve = pendingApproval; pendingApproval = null; consumedApprovalInput = true;
      resolve(line.trim().toLowerCase());
    }
  });
  const askApproval = async (message, { destructive = false } = {}) => {
    if (!process.stdin.isTTY) return false;
    const expected = destructive ? 'yes, run' : 'yes';
    process.stdout.write(`${message}${destructive ? '\nType "yes, run" to proceed: ' : '\nType "yes" to proceed: '}`);
    const answer = await new Promise((resolve) => { pendingApproval = resolve; });
    return answer === expected;
  };
  let multiline = false;
  let multilineLines = [];
  let writePendingPath = null;
  let writeLines = [];
  const writeProjectFile = async (relative, content) => {
    if (content.length > 1000000) throw new Error('File content exceeds the 1 MB safety limit.');
    let overwrite = false;
    try { await project.resolve(relative, { mustExist: true }); overwrite = true; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (overwrite && !(await askApproval(`Overwrite ${relative}?`))) { logger.warn('Write cancelled.'); return; }
    await project.write(relative, content, { overwrite });
    logger.success(`Wrote ${relative}`);
  };
  const exit = () => { logger.muted('\nGoodbye from ZENX.'); rl.close(); process.exit(0); };
  process.on('SIGINT', exit);
  rl.prompt();
  for await (let input of rl) {
    if (consumedApprovalInput) { consumedApprovalInput = false; continue; }
    input = input.trimEnd();
    if (writePendingPath !== null) {
      if (input.trim() === '/write-end') {
        const target = writePendingPath; const content = writeLines.join('\\n');
        writePendingPath = null; writeLines = []; rl.setPrompt('zenx > ');
        try { await writeProjectFile(target, content); } catch (error) { logger.error(friendlyError(error)); }
      } else { writeLines.push(input); rl.setPrompt('... '); rl.prompt(); continue; }
      rl.prompt(); continue;
    }
    if (!input.trim() && !multiline) { rl.prompt(); continue; }
    try {
      if (multiline) {
        if (input.trim() === '/send') { input = multilineLines.join('\n'); multilineLines = []; multiline = false; rl.setPrompt('zenx > '); }
        else { multilineLines.push(input); rl.setPrompt('... '); rl.prompt(); continue; }
      }
      if (!input.trim()) { rl.prompt(); continue; }
      if (input.startsWith('/')) {
        const [command, ...args] = input.trim().split(/\s+/); const arg = args.join(' ');
        switch (command.toLowerCase()) {
          case '/help': showHelp(agentMode); break;
          case '/exit': case '/quit': exit(); break;
          case '/model':
            if (arg) { session.model = arg; logger.success(`Model set to ${session.model}.`); }
            else console.log(`Current model: ${session.model}`);
            break;
          case '/models': await showModels(client.provider); break;
          case '/clear': session.clear(); logger.success('Conversation context cleared.'); break;
          case '/history': showHistory(session); break;
          case '/usage': showUsage(session); break;
          case '/save': logger.success(`Saved conversation to ${await session.save(arg || undefined)}`); break;
          case '/config':
            if (args[0] === 'set-key') logger.info('Run `zenx --set-key` to securely store an API key without echoing it.');
            else console.log(`Provider: Bansos.gratis\nBase URL: ${config.baseURL}\nModel: ${session.model}\nAPI key: ${config.apiKey ? 'configured (hidden)' : 'not configured'}\nConfig file: ${await import('./core/config.js').then((m) => m.configPath())}`);
            break;
          case '/multiline': multiline = true; multilineLines = []; rl.setPrompt('... '); console.log('Enter your text; finish with /send.'); break;
          case '/inspect': if (!project) throw new Error('Enable coding-agent mode with: zenx --agent'); else console.log((await project.list(arg || '.')).join('\n') || '(empty directory)'); break;
          case '/read': if (!project) throw new Error('Enable coding-agent mode with: zenx --agent'); else console.log(await project.read(arg)); break;
          case '/write': {
            if (!project) throw new Error('Enable coding-agent mode with: zenx --agent');
            const match = arg.match(/^(\S+)(?:\s+([\s\S]*))?$/);
            if (!match) throw new Error('Usage: /write <relative-path> [content]');
            if (match[2] === undefined) {
              writePendingPath = match[1]; writeLines = []; rl.setPrompt('... ');
              console.log('Enter file contents; finish with /write-end.');
            } else await writeProjectFile(match[1], match[2]);
            break;
          }
          case '/run': {
            if (!project) throw new Error('Enable coding-agent mode with: zenx --agent');
            const result = await executeCommand(arg, project.root, askApproval); console.log(result.output); if (result.code !== undefined) console.log(`Exit code: ${result.code}`); break;
          }
          case '/git': {
            if (!project) throw new Error('Enable coding-agent mode with: zenx --agent');
            const result = await executeCommand('git status --short && git diff --', project.root, async () => true); console.log(result.output); break;
          }
          default: logger.warn(`Unknown command: ${command}. Type /help.`);
        }
      } else {
        if (input.endsWith('\\')) {
          multiline = true; multilineLines = [input.slice(0, -1)]; rl.setPrompt('... '); rl.prompt(); continue;
        }
        if (!config.apiKey) { logger.error('API key missing. Set BANSOS_API_KEY or run `zenx --set-key`.'); rl.prompt(); continue; }
        session.add('user', input);
        let system = 'You are ZENX CLI, a helpful and accurate coding assistant. Use markdown for readable answers.';
        if (agentMode) system = `${AGENT_SYSTEM_PROMPT}\n\n${await projectContext(project)}`;
        const loading = spinner(rl);
        try {
          const stream = createMarkdownStream((text) => process.stdout.write(text));
          const result = await client.chat({ model: session.model, history: session.messages.slice(0, -1), input, system, onToken: (token) => { loading.stop(); stream.push(token); } });
          loading.stop(); stream.end();
          if (result.content) process.stdout.write('\n');
          session.add('assistant', result.content); session.addUsage(result.usage);
        } catch (error) { loading.stop(); session.messages.pop(); logger.error(friendlyError(error)); }
      }
    } catch (error) { logger.error(friendlyError(error)); }
    rl.prompt();
  }
}
async function projectContext(project) {
  const files = await project.inspect({ maxFiles: 50, maxBytes: 80000 });
  const useful = files.filter(({ path: name }) => {
    if (/(^|\/)(\.env|credentials?|secrets?)(\.|$)/i.test(name) || /\.(pem|key|p12|pfx|sqlite|db|lock|png|jpe?g|gif|pdf|zip|gz|wasm)$/i.test(name)) return false;
    return /\.(js|jsx|ts|tsx|mjs|cjs|py|go|rs|java|kt|php|rb|sh|sql|html|css|json|ya?ml|toml|md|txt)$/i.test(name) || /(^|\/)(readme|license|makefile|dockerfile)$/i.test(name);
  }).slice(0, 16);
  const sections = [];
  let total = 0;
  for (const file of useful) {
    try {
      const content = await project.read(file.path, 9000);
      const section = '### ' + file.path + '\n```\n' + content + '\n```';
      if (total + section.length > 36000) break;
      sections.push(section); total += section.length;
    } catch { /* Skip unreadable, large, or non-text files. */ }
  }
  return `Project root: ${project.root}\nProject file context below is read-only; do not assume changes have been applied.\n${sections.length ? sections.join('\n\n') : '(No eligible source files found yet.)'}`;
}

main().catch((error) => { logger.error(friendlyError(error)); process.exitCode = 1; });
