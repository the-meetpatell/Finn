import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

const silent = pino({ level: 'silent' });

describe('identity service', () => {
  it('GET /healthz returns 200 with the expected body', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', service: 'identity', version: '0.0.0' });
    await app.close();
  });

  it('GET /readyz returns 200', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('unknown route returns 404 with a structured body', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/does-not-exist' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'not_found' });
    await app.close();
  });
});
