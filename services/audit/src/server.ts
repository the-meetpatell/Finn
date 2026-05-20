/**
 * services/audit — Phase 0 skeleton.
 *
 * Append-only audit event ingest + verify. Real persistence (AlloyDB
 * INSERT-only role + Cloud Storage Bucket Lock mirror) lands in
 * Phase 0 Week 3 — see plan §10 and threat-models/audit.md.
 */

import {
  AuditEventInputSchema,
  HealthResponseSchema,
  SignedAuditEventSchema,
  type TenantId,
  TenantIdSchema,
} from '@finn/types';
import Fastify from 'fastify';
import pino, { type Logger } from 'pino';
import { z } from 'zod';
import { type AuditStore, createInMemoryStore } from './store.js';

const SERVICE = 'audit' as const;
const VERSION = '0.0.0';

// Placeholder per-tenant key derivation. Phase 0 Week 3 replaces this
// with Cloud KMS HSM-backed key fetch.
const deriveDevSigningKeyHex = (tenantId: TenantId): string => {
  // 32 bytes hex derived deterministically — DEV ONLY.
  let s = '';
  for (let i = 0; i < 64; i++) s += tenantId[(i * 7) % tenantId.length] ?? '0';
  return s
    .replace(/[^0-9a-f]/gi, '0')
    .slice(0, 64)
    .padEnd(64, '0')
    .toLowerCase();
};

export interface BuildServerOptions {
  readonly logger?: Logger;
  readonly store?: AuditStore;
}

export const buildServer = (opts: BuildServerOptions = {}) => {
  const logger = opts.logger ?? pino({ level: process.env['LOG_LEVEL'] ?? 'info', name: SERVICE });
  const store =
    opts.store ??
    createInMemoryStore({
      signingKeyFor: (tenantId) => ({
        tenantId,
        signingKeyHex: deriveDevSigningKeyHex(tenantId),
        signingKeyId: 'dev-placeholder-v0',
      }),
    });

  const app = Fastify({ loggerInstance: logger, trustProxy: true });

  app.get('/healthz', async () =>
    HealthResponseSchema.parse({ status: 'ok', service: SERVICE, version: VERSION }),
  );

  app.post('/events', async (req, reply) => {
    const parsed = AuditEventInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_event', issues: parsed.error.issues });
    }
    const signed = store.append(parsed.data);
    return reply.code(201).send(SignedAuditEventSchema.parse(signed));
  });

  // Tenant-scoped list. Real implementation enforces RLS at DB layer;
  // in Phase 0 the in-memory store partitions per tenant by construction.
  const listParams = z.object({ tenantId: TenantIdSchema });
  app.get('/tenants/:tenantId/events', async (req, reply) => {
    const params = listParams.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_tenant_id' });
    return store.list(params.data.tenantId);
  });

  app.get('/tenants/:tenantId/verify', async (req, reply) => {
    const params = listParams.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: 'invalid_tenant_id' });
    return store.verifyTenant(params.data.tenantId);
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
  const port = Number(process.env['PORT'] ?? 8083);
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
