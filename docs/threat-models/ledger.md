# Threat model — `services/ledger`

**Phase:** Phase 0
**Owner:** Lead Engineer
**Last reviewed:** 2026-05-21

## Scope

Immutable double-entry ledger. Sole writer of journal entries. Enforces debit==credit invariant. Period locking. Reversal entries (never UPDATE — always a compensating entry).

## Trust boundaries

- **services ↔ ledger** (mTLS, gRPC).
- **ledger ↔ AlloyDB** (RLS-enforced).
- **ledger ↔ audit** (every post emits an audit event).
- **ledger ↔ policy-engine** (consults for amount thresholds before posting).

## STRIDE

### Spoofing

| Threat | Mitigation |
|---|---|
| Service posts to another tenant's ledger | RLS by `tenant_id`; `app.tenant_id` set per-tx; caller's mTLS-asserted tenant context |

### Tampering

| Threat | Mitigation |
|---|---|
| Modify a posted journal entry | Entries are append-only; reversals via compensating entry; UPDATE denied at DB role level |
| Imbalanced entry posts (debit ≠ credit) | DB CHECK constraint on `sum(debit_minor) = sum(credit_minor)` per entry; application also validates; both must agree |
| Backdated entry sneaks into a closed period | `Ledger.locked_until` enforced; entries with `posted_at < locked_until` rejected with explicit error |

### Repudiation

| Threat | Mitigation |
|---|---|
| Agent denies posting | Every post emits audit event with `created_by_agent` + workflow ID; Temporal history is independent witness |

### Information disclosure

| Threat | Mitigation |
|---|---|
| Cross-tenant journal exposure | RLS + adversarial CI test (`tests/adversarial/cross-tenant.test.ts`) |
| Sensitive memo leaks (e.g., payroll commentary) | Memos with the `sensitive=true` flag are field-encrypted with the per-tenant CMEK |

### Denial of service

| Threat | Mitigation |
|---|---|
| Flood of micro-postings inflates DB | Per-tenant write throttle; oversized batches paginated |

### Elevation of privilege

| Threat | Mitigation |
|---|---|
| Application code attempts UPDATE/DELETE on `journal_entries` | DB role lacks UPDATE/DELETE; CI asserts |
| Posting bypasses policy check on amount | `post` RPC requires `decision_id` from policy-engine for amounts > tenant threshold |

## Open issues

- [ ] FX handling for multi-currency entries — design in Phase 1 (before first Books Agent uses it).
- [ ] Period-locking workflow with auditor sign-off — design in Phase 1.
