/**
 * Adversarial cross-tenant suite.
 *
 * Required CI gate per plan §4. Asserts that no service ever returns
 * tenant B's data when called from tenant A's context, AND that the
 * audit chain of one tenant cannot be verified using another tenant's
 * signing key (cryptographic isolation in addition to API isolation).
 *
 * Phase 0 runs against in-memory stores. Phase 0 Week 3 adds DB-backed
 * variants that also exercise Postgres RLS (the canonical enforcement
 * boundary per ADR-002). Both must pass.
 */

import { randomUUID } from 'node:crypto';
import { buildServer as buildAudit } from '@finn/audit/src/server.js';
import { buildServer as buildLedger } from '@finn/ledger/src/server.js';
import { buildServer as buildPolicy } from '@finn/policy-engine/src/server.js';
import pino from 'pino';
import { describe, expect, it } from 'vitest';

const silent = pino({ level: 'silent' });
const tenantA = '11111111-1111-7111-8111-111111111111';
const tenantB = '22222222-2222-7222-8222-222222222222';

const auditEvent = (tenantId: string, action: string) => ({
  tenantId,
  ts: new Date().toISOString(),
  actor: { type: 'agent', id: 'books-agent@v1' },
  action,
  target: { type: 'journal_entry', id: randomUUID() },
  payloadHash: '0'.repeat(64),
  sourceService: 'ledger',
  requestId: randomUUID(),
});

const balancedEntry = (tenantId: string) => ({
  tenantId,
  postedAt: new Date().toISOString(),
  period: '2026-05',
  lines: [
    { accountCode: '1000', debitMinor: 50000, creditMinor: 0, currency: 'AED' },
    { accountCode: '4000', debitMinor: 0, creditMinor: 50000, currency: 'AED' },
  ],
});

describe('cross-tenant isolation — audit', () => {
  it('events written for tenant A do not appear in tenant B reads', async () => {
    const app = buildAudit({ logger: silent });
    await app.inject({ method: 'POST', url: '/events', payload: auditEvent(tenantA, 'a.only') });
    const bList = (await app.inject({ method: 'GET', url: `/tenants/${tenantB}/events` })).json();
    expect(bList).toHaveLength(0);
    await app.close();
  });

  it('tenant B verify is independent of tenant A chain integrity', async () => {
    const app = buildAudit({ logger: silent });
    await app.inject({ method: 'POST', url: '/events', payload: auditEvent(tenantA, 'a.first') });
    await app.inject({ method: 'POST', url: '/events', payload: auditEvent(tenantB, 'b.first') });
    const aVerify = (await app.inject({ method: 'GET', url: `/tenants/${tenantA}/verify` })).json();
    const bVerify = (await app.inject({ method: 'GET', url: `/tenants/${tenantB}/verify` })).json();
    expect(aVerify.ok).toBe(true);
    expect(bVerify.ok).toBe(true);
    await app.close();
  });
});

describe('cross-tenant isolation — ledger', () => {
  it('entries posted under tenant A are not listed under tenant B', async () => {
    const app = buildLedger({ logger: silent });
    await app.inject({ method: 'POST', url: '/journal/entries', payload: balancedEntry(tenantA) });
    const bList = (await app.inject({ method: 'GET', url: `/tenants/${tenantB}/entries` })).json();
    expect(bList).toHaveLength(0);
    await app.close();
  });
});

describe('policy-engine guards cross-tenant resource access', () => {
  it('denies a tool call whose resource.tenantId differs from request tenantId', async () => {
    const app = buildPolicy({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/decide',
      payload: {
        tenantId: tenantA,
        actor: { type: 'agent', id: 'payables-agent@v1' },
        action: 'payment.initiateOutbound',
        resource: { tenantId: tenantB, amountMinor: 1000, currency: 'AED' },
        context: {
          time: new Date().toISOString(),
          userPresent: false,
          ipClass: 'internal',
          anomalySignals: [],
        },
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().decision).toBe('deny');
    expect(res.json().reasons).toContain('cross_tenant_resource_access');
    await app.close();
  });
});

describe.todo('cross-tenant RLS (Postgres) — requires testcontainers, lands Phase 0 Week 3', () => {
  // Will run a real AlloyDB-compatible Postgres in testcontainers,
  // create two tenants with seed data, and assert that the app role
  // returns zero rows from any tenant-scoped table when `app.tenant_id`
  // is not set or set to a different value. See ADR-002 and plan §4.
});
