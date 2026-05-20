import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

const silent = pino({ level: 'silent' });
const tenant = '11111111-1111-7111-8111-111111111111';
const baseInput = {
  tenantId: tenant,
  actor: { type: 'agent', id: 'payables-agent@v1' },
  action: 'payment.initiateOutbound',
  resource: { tenantId: tenant, amountMinor: 100_000, currency: 'AED' },
  context: {
    time: '2026-05-21T12:00:00.000Z',
    userPresent: false,
    ipClass: 'internal',
    anomalySignals: [],
  },
};

describe('policy-engine', () => {
  it('GET /healthz', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('payments require approval', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'POST', url: '/decide', payload: baseInput });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.decision).toBe('require_approval');
    expect(body.reasons).toContain('payment_requires_human_approval');
    await app.close();
  });

  it('large payments require dual approval', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: { ...baseInput, resource: { ...baseInput.resource, amountMinor: 10_000_000 } },
    });
    expect(res.json().decision).toBe('require_dual_approval');
    await app.close();
  });

  it('cross-tenant resource access is denied', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: {
        ...baseInput,
        resource: { ...baseInput.resource, tenantId: '22222222-2222-7222-8222-222222222222' },
      },
    });
    expect(res.json().decision).toBe('deny');
    expect(res.json().reasons).toContain('cross_tenant_resource_access');
    await app.close();
  });

  it('unknown action defaults to deny', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: { ...baseInput, action: 'mystery.action' },
    });
    expect(res.json().decision).toBe('deny');
    await app.close();
  });

  it('anomaly signals elevate to dual approval', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: {
        ...baseInput,
        action: 'invoice.list',
        context: { ...baseInput.context, anomalySignals: ['new_payee_off_hours'] },
      },
    });
    expect(res.json().decision).toBe('require_dual_approval');
    await app.close();
  });

  it('read-only listing is allowed when no anomalies', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: { ...baseInput, action: 'invoice.list' },
    });
    expect(res.json().decision).toBe('allow');
    await app.close();
  });

  it('rejects malformed input with 400', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'POST', url: '/decide', payload: { foo: 'bar' } });
    expect(res.statusCode).toBe(400);
    await app.close();
  });
});
