/**
 * OpenCode ACP Backend - OpenCode CLI agent via ACP
 *
 * This module provides a factory function for creating an OpenCode backend
 * that communicates using the Agent Client Protocol (ACP).
 *
 * OpenCode CLI is an open-source terminal-based AI coding assistant that supports
 * multiple model providers.
 */

import { AcpBackend, type AcpBackendOptions, type AcpPermissionHandler } from '../acp/AcpBackend';
import type { AgentBackend, McpServerConfig, AgentFactoryOptions } from '../core';
import { agentRegistry } from '../core';
import { opencodeTransport } from '../transport';
import { logger } from '@/ui/logger';
import {
  OPENCODE_PROVIDER_ENV,
  OPENCODE_MODEL_ENV,
  DEFAULT_OPENCODE_MODEL,
  DEFAULT_OPENCODE_PROVIDER
} from '@/opencode/constants';
import {
  readOpencodeLocalConfig,
  determineOpencodeModel,
  determineOpencodeProvider,
  getOpencodeModelSource
} from '@/opencode/utils/config';

/**
 * Options for creating an OpenCode ACP backend
 */
export interface OpencodeBackendOptions extends AgentFactoryOptions {
  /** Provider to use (anthropic, openai, etc.) */
  provider?: string;

  /** Model to use. If undefined, will use local config, env var, or default. */
  model?: string | null;

  /** MCP servers to make available to the agent */
  mcpServers?: Record<string, McpServerConfig>;

  /** Optional permission handler for tool approval */
  permissionHandler?: AcpPermissionHandler;
}

/**
 * Create an OpenCode backend using ACP.
 *
 * The OpenCode CLI must be installed and available in PATH.
 * Uses the --experimental-acp flag to enable ACP mode (if supported).
 *
 * @param options - Configuration options
 * @returns AgentBackend instance for OpenCode
 */
export function createOpencodeBackend(options: OpencodeBackendOptions): AgentBackend {

  // Try reading from local OpenCode CLI config
  const localConfig = readOpencodeLocalConfig();

  // Get provider and model
  const provider = determineOpencodeProvider(options.provider, localConfig);
  const model = determineOpencodeModel(options.model, localConfig);

  // Command to run opencode
  const opencodeCommand = 'opencode';

  // Build args - use ACP mode if available
  // OpenCode may support --experimental-acp flag similar to Gemini
  const opencodeArgs = ['--experimental-acp'];

  const backendOptions: AcpBackendOptions = {
    agentName: 'opencode',
    cwd: options.cwd,
    command: opencodeCommand,
    args: opencodeArgs,
    env: {
      ...options.env,
      // Pass provider and model via env vars
      [OPENCODE_PROVIDER_ENV]: provider,
      [OPENCODE_MODEL_ENV]: model,
      // Suppress debug output from opencode CLI to avoid stdout pollution
      NODE_ENV: 'production',
      DEBUG: '',
    },
    mcpServers: options.mcpServers,
    permissionHandler: options.permissionHandler,
    transportHandler: opencodeTransport,
    // Check if prompt instructs the agent to change title (for auto-approval of change_title tool)
    hasChangeTitleInstruction: (prompt: string) => {
      const lower = prompt.toLowerCase();
      return lower.includes('change_title') ||
             lower.includes('change title') ||
             lower.includes('set title') ||
             lower.includes('mcp__happy__change_title');
    },
  };

  // Determine model source for logging
  const modelSource = getOpencodeModelSource(options.model, localConfig);

  logger.debug('[OpenCode] Creating ACP SDK backend with options:', {
    cwd: backendOptions.cwd,
    command: backendOptions.command,
    args: backendOptions.args,
    provider: provider,
    model: model,
    modelSource: modelSource,
    mcpServerCount: options.mcpServers ? Object.keys(options.mcpServers).length : 0,
  });

  return new AcpBackend(backendOptions);
}

/**
 * Register OpenCode backend with the global agent registry.
 *
 * This function should be called during application initialization
 * to make the OpenCode agent available for use.
 */
export function registerOpencodeAgent(): void {
  agentRegistry.register('opencode', (opts) => createOpencodeBackend(opts));
  logger.debug('[OpenCode] Registered with agent registry');
}
