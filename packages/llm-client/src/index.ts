/**
 * LLM provider abstraction (see ADR-006 + plan §7).
 *
 * The application never imports `@anthropic-ai/sdk` directly. It calls
 * this client. Switching providers is a config change.
 *
 * Two implementations:
 *   - AnthropicClient: real Claude calls (Opus 4.7 for CFO, Sonnet 4.6 for sub-agents).
 *   - MockLlmClient: deterministic, keyword-driven responses for dev + tests.
 *
 * Selection: ANTHROPIC_API_KEY env var present → AnthropicClient, else MockLlmClient.
 *
 * Tool-call contract: the client returns either a `text` part or a `tool_use`
 * part. Callers validate every tool-use payload against a Zod schema before
 * doing anything with it (defense against prompt injection — plan §6).
 */
import Anthropic from '@anthropic-ai/sdk';

export type LlmRole = 'system' | 'user' | 'assistant';

export interface LlmMessage {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}

export interface LlmTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>; // JSON Schema
}

export interface LlmToolUseBlock {
  readonly type: 'tool_use';
  readonly id: string;
  readonly name: string;
  readonly input: Record<string, unknown>;
}

export interface LlmTextBlock {
  readonly type: 'text';
  readonly text: string;
}

export type LlmContentBlock = LlmTextBlock | LlmToolUseBlock;

export interface LlmCompletion {
  readonly model: string;
  readonly stopReason: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence';
  readonly content: ReadonlyArray<LlmContentBlock>;
}

export type ModelTier = 'opus' | 'sonnet' | 'haiku';

const MODEL_IDS: Record<ModelTier, string> = {
  opus: 'claude-opus-4-7',
  sonnet: 'claude-sonnet-4-6',
  haiku: 'claude-haiku-4-5-20251001',
};

export interface CompleteArgs {
  readonly tier: ModelTier;
  readonly systemPrompt: string;
  readonly messages: ReadonlyArray<LlmMessage>;
  readonly tools?: ReadonlyArray<LlmTool>;
  readonly maxTokens?: number;
}

export interface LlmClient {
  complete(args: CompleteArgs): Promise<LlmCompletion>;
}

// --------- Anthropic implementation ---------

export class AnthropicClient implements LlmClient {
  private readonly client: Anthropic;
  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }
  async complete(args: CompleteArgs): Promise<LlmCompletion> {
    const response = await this.client.messages.create({
      model: MODEL_IDS[args.tier],
      max_tokens: args.maxTokens ?? 1024,
      system: args.systemPrompt,
      messages: args.messages.map((m) => ({ role: m.role, content: m.content })),
      ...(args.tools
        ? {
            tools: args.tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
            })),
          }
        : {}),
    });
    const content: LlmContentBlock[] = response.content
      .map((block): LlmContentBlock | null => {
        if (block.type === 'text') return { type: 'text', text: block.text };
        if (block.type === 'tool_use') {
          return {
            type: 'tool_use',
            id: block.id,
            name: block.name,
            input: block.input as Record<string, unknown>,
          };
        }
        return null;
      })
      .filter((b): b is LlmContentBlock => b !== null);
    return { model: response.model, stopReason: response.stop_reason ?? 'end_turn', content };
  }
}

// --------- Mock implementation ---------

/**
 * Mock client for dev + tests. Pattern-matches the latest user message and
 * returns a canned response or a canned tool call.
 *
 * Patterns (case-insensitive):
 *   "close" or "month-end" or "books"  → routeToBooks tool call (period inferred)
 *   "approve <id>"                     → approveDraft tool call
 *   "post <id>"                        → postDraft tool call
 *   anything else                      → text response
 */
export class MockLlmClient implements LlmClient {
  async complete(args: CompleteArgs): Promise<LlmCompletion> {
    const lastUser = [...args.messages].reverse().find((m) => m.role === 'user');
    const text = (lastUser?.content ?? '').toLowerCase();
    const hasTool = (name: string) => args.tools?.some((t) => t.name === name) ?? false;

    if (/(close|month[- ]?end|reconcile|draft)/.test(text) && hasTool('routeToBooks')) {
      const periodMatch = text.match(/(\d{4})[- /](\d{2})/);
      const period = periodMatch ? `${periodMatch[1]}-${periodMatch[2]}` : '2026-05';
      return {
        model: 'mock',
        stopReason: 'tool_use',
        content: [
          {
            type: 'text',
            text: `I will close the books for ${period}. Routing to the Books Agent now.`,
          },
          { type: 'tool_use', id: `tu_${Date.now()}`, name: 'routeToBooks', input: { period } },
        ],
      };
    }

    if (/\bapprove\b/.test(text) && hasTool('approveDraft')) {
      const idMatch = text.match(/[a-z0-9]{8}-[a-z0-9-]+/);
      const draftId = idMatch ? idMatch[0] : 'all';
      return {
        model: 'mock',
        stopReason: 'tool_use',
        content: [
          { type: 'text', text: `Approving draft ${draftId}.` },
          { type: 'tool_use', id: `tu_${Date.now()}`, name: 'approveDraft', input: { draftId } },
        ],
      };
    }

    return {
      model: 'mock',
      stopReason: 'end_turn',
      content: [
        {
          type: 'text',
          text:
            `Mock CFO (no ANTHROPIC_API_KEY set). I understood: "${lastUser?.content ?? ''}". ` +
            `Try asking me to "close the books for 2026-05" to see the Books Agent run.`,
        },
      ],
    };
  }
}

export const createLlmClient = (): LlmClient => {
  const key = process.env['ANTHROPIC_API_KEY'];
  return key ? new AnthropicClient(key) : new MockLlmClient();
};
