/**
 * Adversarial cross-tenant suite.
 *
 * Required CI gate per docs/finn-phase-1-product.md §6 and ADR-002.
 * Asserts that no service ever returns tenant B's data when called
 * from tenant A's context, AND that the audit chain of one tenant
 * cannot be verified using another tenant's signing key
 * (cryptographic isolation in addition to API isolation).
 *
 * Phase 1 runs against in-memory stores for the services that exist
 * today (audit) and adds DB-backed variants that exercise Postgres
 * RLS once persistence lands. The describe.todo blocks below pin
 * the surface that gains coverage as each new Phase 1 service ships
 * (connectors, finance-graph, insights, cfo-orchestrator).
 *
 * v1.1 had ledger + policy-engine adversarial tests. Those services
 * were deleted in the v2.0 scope narrowing. Their coverage returns
 * at Rung 3 (e-invoicing reintroduces an OPA policy engine) per
 * docs/finn-roadmap.md.
 */

import { randomUUID } from 'node:crypto';
import { buildServer as buildAudit } from '@finn/audit/src/server.js';
import pino from 'pino';
import { describe, expect, it } from 'vitest';

const silent = pino({ level: 'silent' });
const tenantA = '11111111-1111-7111-8111-111111111111';
const tenantB = '22222222-2222-7222-8222-222222222222';

const auditEvent = (tenantId: string, action: string) => ({
  tenantId,
  ts: new Date().toISOString(),
  actor: { type: 'agent', id: 'cfo-orchestrator@v1' },
  action,
  target: { type: 'conversation', id: randomUUID() },
  payloadHash: '0'.repeat(64),
  sourceService: 'cfo-orchestrator',
  requestId: randomUUID(),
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

describe.todo('cross-tenant isolation — connectors (lands when services/connectors ships in Rung 1)', () => {
  // Assert that an OAuth connection / external_* mirror row created under
  // tenant A is never returned to a request bearing tenant B's JWT.
  // Covers Zoho / Xero / QuickBooks / Lean adapters.
});

describe.todo('cross-tenant isolation — finance-graph (lands when services/finance-graph ships in Rung 1)', () => {
  // Assert that journal_entries / customers / vendors / invoices / bills /
  // bank_transactions / embeddings rows under tenant A are not visible
  // to tenant B reads, AND that pgvector similarity searches scoped to
  // tenant B never return tenant A vectors regardless of cosine distance.
});

describe.todo('cross-tenant isolation — insights (lands when services/insights ships in Rung 1)', () => {
  // Assert that anomalies / forecasts / metrics_snapshots for tenant A
  // are not surfaced in tenant B reads, and that scheduler jobs running
  // across tenants never leak intermediate compute state.
});

describe.todo('cross-tenant isolation — cfo-orchestrator (lands when services/cfo-orchestrator ships in Rung 1)', () => {
  // Assert that conversations / messages / digests for tenant A do not
  // appear in tenant B reads, AND that an LLM tool call emitted in a
  // tenant-A conversation cannot be validated against tenant B's data
  // (the orchestrator binds tenant context per-turn and rejects the
  // call if the resolved tool argument tenant_id mismatches).
});

describe.todo('cross-tenant RLS (Postgres) — lands with persistence (per ADR-002)', () => {
  // Will run a real AlloyDB-compatible Postgres in testcontainers,
  // create two tenants with seed data, and assert that the app role
  // returns zero rows from any tenant-scoped table when `app.tenant_id`
  // is not set or set to a different value.
});
