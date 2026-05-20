# Threat model — `services/audit`

**Phase:** Phase 0
**Owner:** Lead Engineer
**Last reviewed:** 2026-05-21

## Scope

Append-only audit-event store. Hash chain per tenant. Mirror to Cloud Storage Bucket Lock. Daily chain verification.

## Trust boundaries

- **services ↔ audit** (mTLS, gRPC + async via Pub/Sub).
- **audit ↔ AlloyDB** (INSERT-only role; no UPDATE / DELETE grants).
- **audit ↔ Cloud Storage** (write to a Bucket Lock-protected bucket).
- **audit ↔ Cloud KMS HSM** (per-tenant signing keys).

## STRIDE

### Spoofing

| Threat | Mitigation |
|---|---|
| Producer claims wrong tenant_id | gRPC metadata + SPIFFE ID stamps source service; tenant_id consistency-checked against caller's request context |

### Tampering

| Threat | Mitigation |
|---|---|
| Edit a row to hide an action | INSERT-only DB role (no UPDATE/DELETE grant). Daily chain verifier catches mismatches |
| Delete the bucket-mirrored archive | Bucket Lock retention policy LOCKED for 7 years; deletion impossible even by project owner |
| Inject a forged event with crafted `prev_hash` | `signed_hash` requires per-tenant HMAC key in Cloud KMS HSM; access logged |
| Replay an old event to corrupt chain | `id` uniqueness enforced; duplicate insert returns existing record (idempotent) |

### Repudiation

| Threat | Mitigation |
|---|---|
| The very purpose of audit. Repudiation defended by: signing keys in HSM; hash chain; chain checkpoint signed daily by a separate platform key; mirror to WORM |

### Information disclosure

| Threat | Mitigation |
|---|---|
| Audit log query leaks payloads from another tenant | Read API enforces RLS; query API requires `tenant_id` claim |
| Payload contains PII | Payloads hashed; large payloads stored at `payload_ref` in Cloud Storage with per-tenant CMEK + bucket condition |

### Denial of service

| Threat | Mitigation |
|---|---|
| Audit write blocks producer | Producer uses Pub/Sub async; audit ingest never on the synchronous hot path |
| Chain verifier overwhelms DB | Verifier reads in batches off a read replica |

### Elevation of privilege

| Threat | Mitigation |
|---|---|
| Application code escalates to UPDATE on `audit_events` | DB role lacks UPDATE/DELETE; Terraform asserts; CI integration test verifies |
| Operator with KMS access signs a forged event | Per-tenant signing keys; access requires step-up + audit-of-audit secondary log; key access alerts |

## Open issues

- [ ] Audit-of-audit (the audit log of accesses to the audit log) — design and ship in Phase 0 Week 3.
