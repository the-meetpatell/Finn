/**
 * services/identity — Phase 0 skeleton.
 *
 * Responsibilities (per plan §3): tenants, users, sessions, SSO, MFA,
 * roles. Wraps WorkOS for AuthN; per-tenant CMEK keyring created here
 * at tenant onboarding (CMEK provisioning will be added when the
 * Cloud KMS client lands — see DEPENDENCIES.md).
 *
 * Phase 0 surface: health/readiness only. Real endpoints land in
 * subsequent commits, each with its own threat-model update.
 */

import { HealthResponseSchema } from '@finn/types';
import Fastify from 'fastify';
import pino, { type Logger } from 'pino';

const SERVICE = 'identity' as const;
const VERSION = '0.0.0';

export interface BuildServerOptions {
  readonly logger?: Logger;
}

export const buildServer = (opts: BuildServerOptions = {}) => {
  const logger =
    opts.logger ??
    pino({
      level: process.env['LOG_LEVEL'] ?? 'info',
      name: SERVICE,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    });

  const app = Fastify({ loggerInstance: logger, disableRequestLogging: false, trustProxy: true });

  app.get('/healthz', async () => {
    const body = HealthResponseSchema.parse({ status: 'ok', service: SERVICE, version: VERSION });
    return body;
  });

  app.get('/readyz', async (_req, reply) => {
    // Phase 0: no downstream dependencies yet, so readiness == liveness.
    // Will check AlloyDB + WorkOS + Cloud KMS in subsequent commits.
    return reply.code(200).send({ status: 'ready' });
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
  const port = Number(process.env['PORT'] ?? 8081);
  const close = async () => {
    app.log.info('shutting down');
    await app.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void close());
  process.on('SIGINT', () => void close());
  app.listen({ port, host: '0.0.0.0' }).catch((err) => {
    app.log.error({ err }, 'failed to start');
    process.exit(1);
  });
}
