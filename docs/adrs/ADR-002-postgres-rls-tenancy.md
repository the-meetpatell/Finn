# ADR-002 — Multi-Tenancy via Postgres Row-Level Security

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

Tenant isolation is enforced at the **database** layer via Postgres Row-Level Security (RLS). Every tenant-scoped table:

1. Carries `tenant_id UUID NOT NULL`.
2. Has RLS enabled and `FORCE`d (so even the table owner is subject to policy).
3. Has a USING + WITH CHECK policy based on `current_setting('app.tenant_id', true)::uuid`.

The application connection role:
- Has `NOBYPASSRLS` (no RLS escape).
- Has table grants but no `SUPERUSER`.
- Sets `SET LOCAL app.tenant_id = '<uuid>'` at the start of every transaction in a request-scoped middleware *before* any application code touches the connection.

## Why

- **The database is the enforcement boundary, not the application.** A forgotten `WHERE tenant_id = ?` in application code cannot leak data because RLS denies the row.
- **Adversarial cross-tenant test** in CI runs without `app.tenant_id` set; the app role must return zero rows from any tenant-scoped table.
- **VPC Service Controls** is the network-layer last-resort exfiltration boundary; RLS is the data-layer first-line.

## Alternatives considered

- **Application-layer tenant filters.** Brittle; one missed `WHERE` clause is catastrophic. Rejected.
- **One database per tenant.** Operationally heavy; harder to run cross-tenant migrations; doesn't scale to thousands of tenants. Rejected.
- **Schema per tenant.** Same scaling issues; also harder backup/restore granularity.

## Consequences

- Connection middleware mandatory: cannot acquire a connection without setting `app.tenant_id` for tenant-scoped operations. Platform-scoped reads use a separate role.
- Every PR runs the cross-tenant adversarial suite (see `tests/adversarial/cross-tenant.test.ts`).
- ORM choice (Kysely / Prisma / pg) must support `SET LOCAL` per transaction. Kysely is the leading candidate (raw queryable, transaction-scoped).
