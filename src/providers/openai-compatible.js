import { ZenxError } from '../utils/errors.js';

export class OpenAICompatibleProvider {
  constructor({ apiKey, baseURL, timeoutMs = 120000 }) { this.apiKey = apiKey; this.baseURL = baseURL; this.timeoutMs = timeoutMs; }
  headers() { return { 'Content-Type': 'application/json', ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}) }; }
  async request(endpoint, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, { ...options, headers: { ...this.headers(), ...options.headers }, signal: controller.signal });
      if (!response.ok) {
        let detail = '';
        try { const body = await response.json(); detail = body.error?.message || body.message || ''; } catch {}
        const err = new ZenxError(detail || `Provider returned HTTP ${response.status}.`, { status: response.status });
        throw err;
      }
      return response;
    } finally { clearTimeout(timer); }
  }
  async listModels() {
    const response = await this.request('/models');
    const body = await response.json();
    return (body.data || body.models || []).map((item) => typeof item === 'string' ? item : item.id).filter(Boolean);
  }
  async chat({ model, messages, onToken }) {
    const response = await this.request('/chat/completions', { method: 'POST', body: JSON.stringify({ model, messages, stream: true, stream_options: { include_usage: true } }) });
    if (!response.body) throw new ZenxError('Provider returned an empty response stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', full = '', usage = {}, timedOut = false;
    const streamTimer = setTimeout(() => { timedOut = true; reader.cancel().catch(() => {}); }, this.timeoutMs);
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          let event;
          try { event = JSON.parse(payload); } catch { continue; }
          if (event.usage) usage = event.usage;
          const text = event.choices?.[0]?.delta?.content;
          if (typeof text === 'string' && text) { full += text; onToken?.(text); }
        }
      }
      if (timedOut) throw new ZenxError('Provider response stream timed out.');
    } finally { clearTimeout(streamTimer); reader.releaseLock(); }
    return { content: full, usage };
  }
}
