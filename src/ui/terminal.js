import readline from 'node:readline';
import { color } from '../utils/logger.js';
export function banner(model, connected) {
  console.log(color('╔══════════════════════════════════╗\n║             ZENX CLI              ║\n║       AI Coding Assistant         ║\n╚══════════════════════════════════╝', 'cyan'));
  console.log(`Model: ${color(model, 'green')}\nProvider: Bansos.gratis\nStatus: ${connected ? color('Configured', 'green') : color('Missing API key', 'yellow')}\n`);
}
export function createInterface() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY), prompt: color('zenx > ', 'cyan') });
  rl.on('SIGINT', () => { rl.close(); process.emit('SIGINT'); });
  return rl;
}
export function readSecret() {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') throw new Error('Secure key entry is unavailable; set BANSOS_API_KEY in the environment instead.');
  return new Promise((resolve, reject) => {
    process.stdout.write('API key (hidden): ');
    const stdin = process.stdin;
    const previousRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    let value = '';
    const finish = (error) => {
      stdin.off('data', onData);
      stdin.setRawMode(Boolean(previousRaw));
      stdin.pause();
      process.stdout.write('\n');
      if (error) reject(error); else resolve(value.trim());
    };
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\\u0003') return finish(new Error('Key entry cancelled.'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\\u007f' || char === '\\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    stdin.on('data', onData);
  });
}
export function spinner(rl, message = 'Thinking') {
  if (!process.stderr.isTTY) return { stop() {} };
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']; let i = 0;
  const timer = setInterval(() => { readline.cursorTo(process.stderr, 0); process.stderr.write(`${frames[i++ % frames.length]} ${message}`); }, 100);
  return { stop() { clearInterval(timer); readline.clearLine(process.stderr, 0); readline.cursorTo(process.stderr, 0); } };
}
