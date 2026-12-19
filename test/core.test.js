import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages } from '../src/core/context.js';
import { Session } from '../src/core/session.js';
import { renderMarkdown } from '../src/ui/markdown.js';
import { INITIAL_MODELS, DEFAULT_BASE_URL } from '../src/core/config.js';
test('context preserves system and newest history within budget', () => {
  const result = buildMessages([{ role: 'user', content: 'old'.repeat(1000) }, { role: 'assistant', content: 'recent answer' }], 'new prompt', { maxTokens: 300, system: 'system' });
  assert.equal(result[0].role, 'system'); assert.equal(result.at(-1).content, 'new prompt');
  assert.ok(result.some((m) => m.content === 'recent answer')); assert.ok(!result.some((m) => m.content.startsWith('old')));
});
test('session tracks messages and provider usage; clear resets both', () => {
  const s = new Session('model-x'); s.add('user', 'hello'); s.addUsage({ prompt_tokens: 5, completion_tokens: 3 });
  assert.equal(s.usage.total_tokens, 8); s.clear(); assert.equal(s.messages.length, 0); assert.equal(s.usage.total_tokens, 0);
});
test('markdown formatter formats basic markdown', () => {
  const result = renderMarkdown('# Hello\n- item\n```js\nconst a = 1;\n```');
  assert.match(result, /Hello/); assert.match(result, /• item/); assert.match(result, /const a = 1;/); assert.doesNotMatch(result, /```/);
});
test('provider default and starter catalog are set', () => { assert.equal(DEFAULT_BASE_URL, 'https://bansos.gratis/v1'); assert.equal(INITIAL_MODELS.length, 12); });
