import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

const silent = pino({ level: 'silent' });
const tenantA = '11111111-1111-7111-8111-111111111111';
const tenantB = '22222222-2222-7222-8222-222222222222';

const makeEvent = (tenantId: string, action: string) => ({
  tenantId,
  ts: '2026-05-21T12:00:00.000Z',
  actor: { type: 'agent', id: 'cfo-orchestrator@v1' },
  action,
  target: { type: 'message', id: randomUUID() },
  payloadHash: '0'.repeat(64),
  sourceService: 'cfo-orchestrator',
  requestId: randomUUID(),
});

describe('audit service', () => {
  it('GET /healthz returns ok', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('POST /events appends and returns a signed event', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/events',
      payload: makeEvent(tenantA, 'tenant.created'),
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.signedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(body.prevHash).toMatch(/^[0-9a-f]{64}$/);
    await app.close();
  });

  it('chains multiple events for a tenant', async () => {
    const app = buildServer({ logger: silent });
    await app.inject({ method: 'POST', url: '/events', payload: makeEvent(tenantA, 'a') });
    await app.inject({ method: 'POST', url: '/events', payload: makeEvent(tenantA, 'b') });
    await app.inject({ method: 'POST', url: '/events', payload: makeEvent(tenantA, 'c') });
    const list = await app.inject({ method: 'GET', url: `/tenants/${tenantA}/events` });
    expect(list.json()).toHaveLength(3);
    const verify = await app.inject({ method: 'GET', url: `/tenants/${tenantA}/verify` });
    expect(verify.json().ok).toBe(true);
    await app.close();
  });

  it('isolates chains across tenants (tenant B cannot see tenant A events)', async () => {
    const app = buildServer({ logger: silent });
    await app.inject({ method: 'POST', url: '/events', payload: makeEvent(tenantA, 'a-event') });
    await app.inject({ method: 'POST', url: '/events', payload: makeEvent(tenantB, 'b-event') });
    const aList = (await app.inject({ method: 'GET', url: `/tenants/${tenantA}/events` })).json();
    const bList = (await app.inject({ method: 'GET', url: `/tenants/${tenantB}/events` })).json();
    expect(aList).toHaveLength(1);
    expect(bList).toHaveLength(1);
    expect(aList[0].action).toBe('a-event');
    expect(bList[0].action).toBe('b-event');
    await app.close();
  });

  it('rejects malformed events with 400', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'POST', url: '/events', payload: { wrong: 'shape' } });
    expect(res.statusCode).toBe(400);
    await app.close();
  });
});
