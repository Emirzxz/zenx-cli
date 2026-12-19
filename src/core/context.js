const CHARS_PER_TOKEN = 4;
export function buildMessages(history, input, { maxTokens = 12000, system = '' } = {}) {
  const budget = maxTokens * CHARS_PER_TOKEN;
  const boundedSystem = system.slice(0, Math.floor(budget * 0.5));
  const boundedInput = input.length > budget * 0.35 ? input.slice(-Math.floor(budget * 0.35)) : input;
  const messages = [];
  if (boundedSystem) messages.push({ role: 'system', content: boundedSystem });
  const available = Math.max(0, budget - boundedSystem.length - boundedInput.length - 128);
  let used = 0;
  const selected = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i];
    const cost = item.content.length + 32;
    if (used + cost > available) break;
    selected.unshift({ role: item.role, content: item.content });
    used += cost;
  }
  return [...messages, ...selected, { role: 'user', content: boundedInput }];
}
