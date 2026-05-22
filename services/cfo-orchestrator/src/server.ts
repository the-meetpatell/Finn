/**
 * services/cfo-orchestrator — Phase 1 (read-only AI CFO).
 *
 * - Holds conversation state in memory (per session — AlloyDB swap is the next milestone).
 * - Streams responses via SSE.
 * - Uses LlmClient abstraction (real Anthropic if ANTHROPIC_API_KEY set, mock otherwise).
 * - No LLM tools surfaced yet. The Phase 1 read-only tool catalog (10 finance.*
 *   tools spec'd in finn-phase-1-product.md §3.3) lands once `finance-graph` and
 *   `insights` services exist. Until then, the orchestrator runs as plain chat.
 * - Audit-emits every received message.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLlmClient, type LlmClient, type LlmMessage } from '@finn/llm-client';
import { HealthResponseSchema, type TenantId, TenantIdSchema } from '@finn/types';
import Fastify from 'fastify';
import pino from 'pino';
import { request as undiciRequest } from 'undici';
import { z } from 'zod';

const SERVICE = 'cfo-orchestrator' as const;
const VERSION = '0.0.0';
const PROMPT_VERSION = 'v1';

const AUDIT_URL = process.env['AUDIT_URL'] ?? 'http://localhost:8083';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CFO_SYSTEM_PROMPT = (() => {
  // Resolve from repo root; works in dev (tsx) and in built dist.
  const candidates = [
    resolve(__dirname, '../../../prompts/cfo', PROMPT_VERSION, 'system.md'),
    resolve(__dirname, '../../prompts/cfo', PROMPT_VERSION, 'system.md'),
  ];
  for (const c of candidates) {
    try {
      return readFileSync(c, 'utf-8');
    } catch {
      /* try next */
    }
  }
  return 'You are Finn, the CFO agent. (Prompt file not found; using fallback.)';
})();

const ChatBodySchema = z.object({
  tenantId: TenantIdSchema,
  userId: z.string().min(1),
  message: z.string().min(1).max(4000),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() }))
    .default([]),
});

interface ChatContext {
  tenantId: TenantId;
  userId: string;
}

const wrapUntrusted = (s: string) => `<untrusted>\n${s}\n</untrusted>`;

const fetchJson = async (url: string, body: unknown, method = 'POST') => {
  const res = await undiciRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.body.json().catch(() => null);
  return { status: res.statusCode, body: json };
};

const emitAudit = async (
  ctx: ChatContext,
  action: string,
  target: { type: string; id: string },
) => {
  await fetchJson(`${AUDIT_URL}/events`, {
    tenantId: ctx.tenantId,
    ts: new Date().toISOString(),
    actor: { type: 'user', id: ctx.userId },
    action,
    target,
    payloadHash: '0'.repeat(64),
    sourceService: 'cfo-orchestrator',
    requestId: crypto.randomUUID(),
  });
};

export interface BuildServerOptions {
  readonly logger?: ReturnType<typeof pino>;
  readonly llm?: LlmClient;
}

export const buildServer = (opts: BuildServerOptions = {}) => {
  const logger = opts.logger ?? pino({ level: process.env['LOG_LEVEL'] ?? 'info', name: SERVICE });
  const llm = opts.llm ?? createLlmClient();
  const app = Fastify({ loggerInstance: logger, trustProxy: true });

  app.get('/healthz', async () =>
    HealthResponseSchema.parse({ status: 'ok', service: SERVICE, version: VERSION }),
  );

  // SSE chat endpoint. Streams text deltas.
  app.post('/chat', async (req, reply) => {
    const parsed = ChatBodySchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({ error: 'invalid_input', issues: parsed.error.issues });
    const ctx: ChatContext = { tenantId: parsed.data.tenantId, userId: parsed.data.userId };

    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    const send = (event: string, data: unknown) => {
      reply.raw.write(`event: ${event}\n`);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await emitAudit(ctx, 'cfo.message_received', { type: 'message', id: crypto.randomUUID() });

      const messages: LlmMessage[] = [
        ...parsed.data.history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: wrapUntrusted(parsed.data.message) },
      ];
      const completion = await llm.complete({
        tier: 'opus',
        systemPrompt: CFO_SYSTEM_PROMPT,
        messages,
        maxTokens: 1024,
      });

      send('meta', { model: completion.model, promptVersion: PROMPT_VERSION });
      for (const block of completion.content) {
        if (block.type === 'text') {
          send('text', { text: block.text });
        }
      }
      send('done', { stopReason: completion.stopReason });
    } catch (err) {
      logger.error({ err }, 'chat error');
      send('error', {
        error: 'internal_error',
        message: err instanceof Error ? err.message : 'unknown',
      });
    } finally {
      reply.raw.end();
    }
  });

  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'not_found' }));
  app.setErrorHandler((err, _req, reply) => {
    logger.error({ err }, 'unhandled error');
    return reply.code(500).send({ error: 'internal_error' });
  });

  return app;
};

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const app = buildServer();
  const port = Number(process.env['PORT'] ?? 8086);
  const close = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void close());
  process.on('SIGINT', () => void close());
  app.listen({ port, host: '0.0.0.0' }).catch((err) => {
    app.log.error({ err }, 'failed');
    process.exit(1);
  });
}
