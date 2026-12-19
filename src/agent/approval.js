import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
const DESTRUCTIVE = /\b(rm|rmdir|del|erase|format|mkfs|shutdown|reboot|diskpart|dropdb|truncate)\b|\b(git\s+reset\s+--hard|git\s+clean\s+-[fd]|\bRemove-Item\b.*-Recurse)\b/i;
export function isDestructive(command) { return DESTRUCTIVE.test(command); }
export async function approve(message, { destructive = false } = {}) {
  if (!stdin.isTTY) return false;
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const expected = destructive ? 'yes, run' : 'yes';
    const answer = (await rl.question(`${message}${destructive ? '\nThis command looks destructive. Type "yes, run" to proceed' : 'Type "yes" to proceed'}: `)).trim().toLowerCase();
    return answer === expected;
  } finally { rl.close(); }
}
