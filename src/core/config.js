import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { ZenxError } from '../utils/errors.js';

export const DEFAULT_BASE_URL = 'https://bansos.gratis/v1';
export const DEFAULT_MODEL = 'gpt-6.3-astra';
export const INITIAL_MODELS = [
  'claude-fable-5.2', 'claude-opus-5.5', 'gpt-6.3-astra', 'gpt-6.2-sol',
  'gemini-4-carbon', 'gemini-4-neon', 'deepseek-v4.1-flash-1017',
  'deepseek-v4.1-flash-1214', 'qwen4-max', 'glm-5.4', 'kimi-k3.1-pro', 'minimax-m4',
];
export const configPath = () => path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'zenx-cli', 'config.json');

async function readLocal() {
  try { return JSON.parse(await fs.readFile(configPath(), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return {}; if (error instanceof SyntaxError) throw new ZenxError(`Invalid JSON in ${configPath()}`); throw error; }
}
export async function loadConfig() {
  const local = await readLocal();
  return {
    apiKey: process.env.BANSOS_API_KEY || local.apiKey || '',
    baseURL: (process.env.ZENX_BASE_URL || local.baseURL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    model: process.env.ZENX_MODEL || local.model || DEFAULT_MODEL,
    timeoutMs: Number(process.env.ZENX_TIMEOUT_MS || local.timeoutMs || 120000),
  };
}
export async function saveConfig(patch) {
  const current = await readLocal();
  const next = { ...current, ...patch };
  if (next.apiKey !== undefined && typeof next.apiKey !== 'string') throw new ZenxError('API key must be a string.');
  const file = configPath();
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fs.chmod(path.dirname(file), 0o700).catch(() => {});
  await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
  await fs.chmod(file, 0o600).catch(() => {});
  return file;
}
