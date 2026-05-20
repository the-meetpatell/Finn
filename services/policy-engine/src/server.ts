/**
 * services/policy-engine — Phase 0 skeleton.
 *
 * Hosts the platform floor policy (`floor-policy.ts`). The OPA bundle
 * integration for tenant-overlay policies lands in Phase 0 Week 2.
 *
 * See plan §6 and ADR-004.
 */

import { HealthResponseSchema, PolicyDecisionSchema, PolicyInputSchema } from '@finn/types';
import Fastify from 'fastify';
import pino, { type Logger } from 'pino';
import { evaluateFloor } from './floor-policy.js';

const SERVICE = 'policy-engine' as const;
const VERSION = '0.0.0';

export interface BuildServerOptions {
  readonly logger?: Logger;
}

export const buildServer = (opts: BuildServerOptions = {}) => {
  const logger = opts.logger ?? pino({ level: process.env['LOG_LEVEL'] ?? 'info', name: SERVICE });
  const app = Fastify({ loggerInstance: logger, trustProxy: true });

  app.get('/healthz', async () =>
    HealthResponseSchema.parse({ status: 'ok', service: SERVICE, version: VERSION }),
  );

  app.post('/decide', async (req, reply) => {
    const parsed = PolicyInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', issues: parsed.error.issues });
    }
    const decision = evaluateFloor(parsed.data);
    return PolicyDecisionSchema.parse(decision);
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
  const port = Number(process.env['PORT'] ?? 8082);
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
