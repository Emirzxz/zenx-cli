import { spawn } from 'node:child_process';
import { isDestructive, approve } from './approval.js';
import { ZenxError } from '../utils/errors.js';
export async function executeCommand(command, cwd, approval = approve) {
  if (!command.trim() || command.length > 2000) throw new ZenxError('Command is empty or too long.');
  if (!(await approval(`Approve executing in ${cwd}:\n  ${command}`, { destructive: isDestructive(command) }))) return { approved: false, output: 'Command not approved.' };
  return new Promise((resolve, reject) => {
    const child = spawn(command, [], { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let output = '', timedOut = false, overflow = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, 120000);
    const append = (chunk) => {
      output += chunk.toString();
      if (output.length > 50000) { output = output.slice(-50000); if (!overflow) { overflow = true; child.kill(); } }
    };
    child.stdout.on('data', append); child.stderr.on('data', append);
    child.on('error', (error) => { clearTimeout(timer); reject(error); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const suffix = timedOut ? '\\n[command timed out after 120 seconds]' : overflow ? '\\n[output truncated at 50 KB]' : '';
      resolve({ approved: true, code: timedOut ? 124 : code, output: `${output || '(no output)'}${suffix}` });
    });
  });
}
