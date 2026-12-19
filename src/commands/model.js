import { INITIAL_MODELS } from '../core/config.js';
import { logger } from '../utils/logger.js';
export async function showModels(provider) {
  try { const remote = await provider.listModels(); const models = [...new Set([...remote, ...INITIAL_MODELS])]; logger.info('Available models (provider + starter catalog):'); for (const model of models) console.log(`  ${model}`); }
  catch (error) { logger.warn(`Could not fetch /models: ${error.message}`); logger.info('Starter catalog (model IDs are provider-defined, not verified upstream):'); for (const model of INITIAL_MODELS) console.log(`  ${model}`); }
}
