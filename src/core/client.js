import { buildMessages } from './context.js';
import { OpenAICompatibleProvider } from '../providers/openai-compatible.js';

export class ZenxClient {
  constructor(config) { this.provider = new OpenAICompatibleProvider(config); }
  listModels() { return this.provider.listModels(); }
  chat({ model, history, input, system, onToken }) {
    const messages = buildMessages(history, input, { system });
    return this.provider.chat({ model, messages, onToken });
  }
}
