import { color } from '../utils/logger.js';
// Dependency-free terminal markdown formatter; preserves fenced code verbatim.
export function renderMarkdown(text) {
  const out = []; let inCode = false; let code = [];
  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      if (inCode) { out.push(color(code.join('\n'), 'magenta')); code = []; inCode = false; }
      else inCode = true;
      continue;
    }
    if (inCode) { code.push(`  ${line}`); continue; }
    out.push(formatLine(line));
  }
  if (code.length) out.push(color(code.join('\n'), 'magenta'));
  return out.join('\n');
}
function formatLine(line) {
  return line.replace(/^#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, (_, s) => color(s, 'bold')).replace(/`([^`]+)`/g, (_, s) => color(s, 'yellow')).replace(/^[-*+]\s+/, '• ');
}
export function createMarkdownStream(write) {
  let pending = '', inCode = false;
  const emitLine = (line) => {
    if (line.trimStart().startsWith('```')) { inCode = !inCode; return; }
    write(`${inCode ? color(`  ${line}`, 'magenta') : formatLine(line)}\n`);
  };
  return {
    push(chunk) {
      pending += chunk;
      const lines = pending.split('\n'); pending = lines.pop() || '';
      for (const line of lines) emitLine(line);
    },
    end() { if (pending) emitLine(pending); pending = ''; },
  };
}
