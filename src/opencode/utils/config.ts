/**
 * OpenCode Configuration Utilities
 *
 * Utilities for reading and writing OpenCode CLI configuration files,
 * including API keys, tokens, and model settings.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { logger } from '@/ui/logger';
import { OPENCODE_MODEL_ENV, DEFAULT_OPENCODE_MODEL, OPENCODE_PROVIDER_ENV, DEFAULT_OPENCODE_PROVIDER } from '../constants';

/**
 * Result of reading OpenCode local configuration
 */
export interface OpencodeLocalConfig {
  provider: string | null;
  model: string | null;
  apiKey: string | null;
}

/**
 * Try to read OpenCode config from local OpenCode CLI config
 * OpenCode stores config in ~/.opencode/ or ~/.config/opencode/
 */
export function readOpencodeLocalConfig(): OpencodeLocalConfig {
  let provider: string | null = null;
  let model: string | null = null;
  let apiKey: string | null = null;

  // Try common OpenCode CLI config locations
  const possiblePaths = [
    join(homedir(), '.opencode', 'config.json'),
    join(homedir(), '.config', 'opencode', 'config.json'),
    join(homedir(), '.opencode', 'settings.json'),
  ];

  for (const configPath of possiblePaths) {
    if (existsSync(configPath)) {
      try {
        const config = JSON.parse(readFileSync(configPath, 'utf-8'));

        // Try to read provider from config
        if (!provider) {
          const foundProvider = config.provider || config.OPENCODE_PROVIDER;
          if (foundProvider && typeof foundProvider === 'string') {
            provider = foundProvider;
            logger.debug(`[OpenCode] Found provider in ${configPath}: ${provider}`);
          }
        }

        // Try to read model from config
        if (!model) {
          const foundModel = config.model || config.OPENCODE_MODEL;
          if (foundModel && typeof foundModel === 'string') {
            model = foundModel;
            logger.debug(`[OpenCode] Found model in ${configPath}: ${model}`);
          }
        }

        // Try to read API key from config
        if (!apiKey) {
          const foundKey = config.apiKey || config.api_key || config.OPENCODE_API_KEY;
          if (foundKey && typeof foundKey === 'string') {
            apiKey = foundKey;
            logger.debug(`[OpenCode] Found API key in ${configPath}`);
          }
        }
      } catch (error) {
        logger.debug(`[OpenCode] Failed to read config from ${configPath}:`, error);
      }
    }
  }

  return { provider, model, apiKey };
}

/**
 * Determine the model to use based on priority:
 * 1. Explicit model parameter (if provided)
 * 2. Environment variable (OPENCODE_MODEL)
 * 3. Local config file
 * 4. Default model
 *
 * @param explicitModel - Model explicitly provided (undefined = check sources, null = skip config)
 * @param localConfig - Local config result from readOpencodeLocalConfig()
 * @returns The model string to use
 */
export function determineOpencodeModel(
  explicitModel: string | null | undefined,
  localConfig: OpencodeLocalConfig
): string {
  if (explicitModel !== undefined) {
    if (explicitModel === null) {
      // Explicitly null - use env or default, skip local config
      return process.env[OPENCODE_MODEL_ENV] || DEFAULT_OPENCODE_MODEL;
    } else {
      // Model explicitly provided - use it
      return explicitModel;
    }
  } else {
    // No explicit model - check env var first (user override), then local config, then default
    const envModel = process.env[OPENCODE_MODEL_ENV];
    logger.debug(`[OpenCode] Model selection: env[OPENCODE_MODEL_ENV]=${envModel}, localConfig.model=${localConfig.model}, DEFAULT=${DEFAULT_OPENCODE_MODEL}`);
    const model = envModel || localConfig.model || DEFAULT_OPENCODE_MODEL;
    logger.debug(`[OpenCode] Selected model: ${model}`);
    return model;
  }
}

/**
 * Determine the provider to use based on priority:
 * 1. Explicit provider parameter (if provided)
 * 2. Environment variable (OPENCODE_PROVIDER)
 * 3. Local config file
 * 4. Default provider
 *
 * @param explicitProvider - Provider explicitly provided
 * @param localConfig - Local config result from readOpencodeLocalConfig()
 * @returns The provider string to use
 */
export function determineOpencodeProvider(
  explicitProvider: string | null | undefined,
  localConfig: OpencodeLocalConfig
): string {
  if (explicitProvider) {
    return explicitProvider;
  }

  const envProvider = process.env[OPENCODE_PROVIDER_ENV];
  logger.debug(`[OpenCode] Provider selection: env[OPENCODE_PROVIDER_ENV]=${envProvider}, localConfig.provider=${localConfig.provider}, DEFAULT=${DEFAULT_OPENCODE_PROVIDER}`);
  const provider = envProvider || localConfig.provider || DEFAULT_OPENCODE_PROVIDER;
  logger.debug(`[OpenCode] Selected provider: ${provider}`);
  return provider;
}

/**
 * Save model to OpenCode config file
 *
 * @param model - The model name to save
 */
export function saveOpencodeModelToConfig(model: string): void {
  try {
    const configDir = join(homedir(), '.opencode');
    const configPath = join(configDir, 'config.json');

    // Create directory if it doesn't exist
    if (!existsSync(configDir)) {
      mkdirSync(configDir, { recursive: true });
    }

    // Read existing config or create new one
    let config: any = {};
    if (existsSync(configPath)) {
      try {
        config = JSON.parse(readFileSync(configPath, 'utf-8'));
      } catch (error) {
        logger.debug(`[OpenCode] Failed to read existing config, creating new one`);
        config = {};
      }
    }

    // Update model in config
    config.model = model;

    // Write config back
    writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
    logger.debug(`[OpenCode] Saved model "${model}" to ${configPath}`);
  } catch (error) {
    logger.debug(`[OpenCode] Failed to save model to config:`, error);
    // Don't throw - this is not critical
  }
}

/**
 * Get the initial model value for UI display
 * Priority: env var > local config > default
 *
 * @returns The initial model string
 */
export function getInitialOpencodeModel(): string {
  const localConfig = readOpencodeLocalConfig();
  return process.env[OPENCODE_MODEL_ENV] || localConfig.model || DEFAULT_OPENCODE_MODEL;
}

/**
 * Determine the source of the model for logging purposes
 *
 * @param explicitModel - Model explicitly provided (undefined = check sources, null = skip config)
 * @param localConfig - Local config result from readOpencodeLocalConfig()
 * @returns Source identifier: 'explicit' | 'env-var' | 'local-config' | 'default'
 */
export function getOpencodeModelSource(
  explicitModel: string | null | undefined,
  localConfig: OpencodeLocalConfig
): 'explicit' | 'env-var' | 'local-config' | 'default' {
  if (explicitModel !== undefined && explicitModel !== null) {
    return 'explicit';
  } else if (process.env[OPENCODE_MODEL_ENV]) {
    return 'env-var';
  } else if (localConfig.model) {
    return 'local-config';
  } else {
    return 'default';
  }
}
