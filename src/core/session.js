import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';

export class Session {
  constructor(model) { this.model = model; this.messages = []; this.createdAt = new Date().toISOString(); this.usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }; }
  add(role, content) { this.messages.push({ role, content, at: new Date().toISOString() }); }
  clear() { this.messages = []; this.usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }; }
  addUsage(usage = {}) {
    const prompt = Number(usage.prompt_tokens || 0);
    const completion = Number(usage.completion_tokens || 0);
    this.usage.prompt_tokens += prompt;
    this.usage.completion_tokens += completion;
    this.usage.total_tokens += Number(usage.total_tokens ?? (prompt + completion));
  }
  async save(file) {
    const target = path.resolve(file || path.join(os.homedir(), '.zenx-history.json'));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, `${JSON.stringify({ model: this.model, createdAt: this.createdAt, messages: this.messages }, null, 2)}\n`, { mode: 0o600 });
    return target;
  }
}
