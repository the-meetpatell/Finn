/**
 * services/ledger — Phase 0 skeleton.
 *
 * Posts double-entry journal entries with the debit==credit invariant
 * enforced. In-memory store; AlloyDB + RLS in Phase 0 Week 3.
 */

import { randomUUID } from 'node:crypto';
import { HealthResponseSchema, TenantIdSchema } from '@finn/types';
import Fastify from 'fastify';
import pino, { type Logger } from 'pino';
import { JournalEntryInputSchema, type PostedEntry } from './journal.js';

const SERVICE = 'ledger' as const;
const VERSION = '0.0.0';

export interface BuildServerOptions {
  readonly logger?: Logger;
}

export const buildServer = (opts: BuildServerOptions = {}) => {
  const logger = opts.logger ?? pino({ level: process.env['LOG_LEVEL'] ?? 'info', name: SERVICE });
  const app = Fastify({ loggerInstance: logger, trustProxy: true });

  // In-memory store, partitioned per tenant (Phase 0 only).
  const entries = new Map<string, PostedEntry[]>();

  app.get('/healthz', async () =>
    HealthResponseSchema.parse({ status: 'ok', service: SERVICE, version: VERSION }),
  );

  app.post('/journal/entries', async (req, reply) => {
    const parsed = JournalEntryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_entry', issues: parsed.error.issues });
    }
    const entry: PostedEntry = { ...parsed.data, id: randomUUID(), status: 'posted' };
    const list = entries.get(parsed.data.tenantId) ?? [];
    list.push(entry);
    entries.set(parsed.data.tenantId, list);
    return reply.code(201).send(entry);
  });

  app.get('/tenants/:tenantId/entries', async (req, reply) => {
    const params = TenantIdSchema.safeParse(
      (req.params as Record<string, string>)['tenantId'] ?? '',
    );
    if (!params.success) return reply.code(400).send({ error: 'invalid_tenant_id' });
    return entries.get(params.data) ?? [];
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
  const port = Number(process.env['PORT'] ?? 8084);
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
