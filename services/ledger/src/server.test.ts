import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

const silent = pino({ level: 'silent' });
const tenantA = '11111111-1111-7111-8111-111111111111';
const tenantB = '22222222-2222-7222-8222-222222222222';

const balancedEntry = {
  tenantId: tenantA,
  postedAt: '2026-05-21T12:00:00.000Z',
  period: '2026-05',
  lines: [
    {
      accountCode: '1000',
      debitMinor: 50000,
      creditMinor: 0,
      currency: 'AED',
      memo: 'Cash receipt',
    },
    {
      accountCode: '4000',
      debitMinor: 0,
      creditMinor: 50000,
      currency: 'AED',
      memo: 'Sales revenue',
    },
  ],
  createdByAgent: 'books-agent@v1',
};

describe('ledger service', () => {
  it('GET /healthz returns ok', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('POST /journal/entries posts a balanced entry', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/journal/entries',
      payload: balancedEntry,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().status).toBe('posted');
    expect(res.json().id).toMatch(/^[0-9a-f-]{36}$/);
    await app.close();
  });

  it('rejects an unbalanced entry (debit != credit)', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/journal/entries',
      payload: {
        ...balancedEntry,
        lines: [
          { accountCode: '1000', debitMinor: 50000, creditMinor: 0, currency: 'AED' },
          { accountCode: '4000', debitMinor: 0, creditMinor: 40000, currency: 'AED' },
        ],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(JSON.stringify(res.json())).toMatch(/debit total must equal credit total/);
    await app.close();
  });

  it('rejects a line with both debit and credit > 0', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/journal/entries',
      payload: {
        ...balancedEntry,
        lines: [
          { accountCode: '1000', debitMinor: 50000, creditMinor: 50000, currency: 'AED' },
          { accountCode: '4000', debitMinor: 0, creditMinor: 0, currency: 'AED' },
        ],
      },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('rejects multi-currency entries in Phase 0', async () => {
    const app = buildServer({ logger: silent });
    const res = await app.inject({
      method: 'POST',
      url: '/journal/entries',
      payload: {
        ...balancedEntry,
        lines: [
          { accountCode: '1000', debitMinor: 50000, creditMinor: 0, currency: 'AED' },
          { accountCode: '4000', debitMinor: 0, creditMinor: 50000, currency: 'USD' },
        ],
      },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('isolates entries across tenants', async () => {
    const app = buildServer({ logger: silent });
    await app.inject({ method: 'POST', url: '/journal/entries', payload: balancedEntry });
    await app.inject({
      method: 'POST',
      url: '/journal/entries',
      payload: { ...balancedEntry, tenantId: tenantB },
    });
    const a = (await app.inject({ method: 'GET', url: `/tenants/${tenantA}/entries` })).json();
    const b = (await app.inject({ method: 'GET', url: `/tenants/${tenantB}/entries` })).json();
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].tenantId).toBe(tenantA);
    expect(b[0].tenantId).toBe(tenantB);
    await app.close();
  });
});
