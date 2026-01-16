/**
 * OpenCode Reasoning Processor
 *
 * Handles agent_thought_chunk events for OpenCode ACP.
 * Extends BaseReasoningProcessor with OpenCode-specific configuration.
 */

import {
    BaseReasoningProcessor,
    ReasoningToolCall,
    ReasoningToolResult,
    ReasoningMessage,
    ReasoningOutput
} from '@/utils/BaseReasoningProcessor';

// Re-export types for backwards compatibility
export type { ReasoningToolCall, ReasoningToolResult, ReasoningMessage, ReasoningOutput };

/**
 * OpenCode-specific reasoning processor.
 */
export class OpencodeReasoningProcessor extends BaseReasoningProcessor {
    protected getToolName(): string {
        return 'OpencodeReasoning';
    }

    protected getLogPrefix(): string {
        return '[OpencodeReasoningProcessor]';
    }

    /**
     * Process a reasoning chunk from agent_thought_chunk.
     * OpenCode sends reasoning as chunks, we accumulate them similar to Codex.
     */
    processChunk(chunk: string): void {
        this.processInput(chunk);
    }

    /**
     * Complete the reasoning section.
     * Called when reasoning is complete (e.g., when status changes to idle).
     * Returns true if reasoning was actually completed, false if there was nothing to complete.
     */
    complete(): boolean {
        return this.completeReasoning();
    }
}
