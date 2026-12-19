import test from 'node:test';
import assert from 'node:assert/strict';
import { OpenAICompatibleProvider } from '../src/providers/openai-compatible.js';
test('provider streams SSE and returns usage', async (t) => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.example/v1/chat/completions'); assert.equal(options.headers.Authorization, 'Bearer test-secret');
    const body = ['data: {"choices":[{"delta":{"content":"hello"}}]}\n\n','data: {"choices":[{"delta":{"content":" world"}}]}\n\n','data: {"choices":[],"usage":{"prompt_tokens":2,"completion_tokens":2,"total_tokens":4}}\n\n','data: [DONE]\n\n'].join('');
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const tokens = []; const provider = new OpenAICompatibleProvider({ apiKey: 'test-secret', baseURL: 'https://api.example/v1' });
  const result = await provider.chat({ model: 'test', messages: [], onToken: (token) => tokens.push(token) });
  assert.equal(result.content, 'hello world'); assert.deepEqual(tokens, ['hello', ' world']); assert.equal(result.usage.total_tokens, 4);
});
test('model endpoint parses the OpenAI data shape', async (t) => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => new Response(JSON.stringify({ data: [{ id: 'alpha' }, { id: 'beta' }] }));
  assert.deepEqual(await new OpenAICompatibleProvider({ baseURL: 'https://api.example/v1' }).listModels(), ['alpha', 'beta']);
});
