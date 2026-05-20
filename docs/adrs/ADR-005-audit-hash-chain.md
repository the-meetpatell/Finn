# ADR-005 — Audit Log: Hash-Chained Postgres + Cloud Storage Bucket Lock

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

The audit log is append-only, hash-chained per tenant, persisted to AlloyDB for indexed forensics, and mirrored hourly to Cloud Storage with a locked retention policy (Bucket Lock, 7-year retention) for compliance WORM. A daily chain-verification job recomputes each tenant's chain and stores a signed checkpoint.

## Chain construction

Each event includes `prev_hash` (the previous event's `signed_hash` for the same tenant) and `signed_hash = HMAC-SHA-256(tenant_signing_key, ts || actor || action || target || payload_hash || prev_hash)`. The first event for a tenant chains to `SHA-256("genesis|" + tenant_id)`. Signing keys are per-tenant, stored in Cloud KMS HSM.

## Why

- **Tamper-evident.** Any retroactive edit invalidates all subsequent `signed_hash` values.
- **Per-tenant keys** enable crypto-shred deletion (destroy the keyring; ciphertext + chain remain but signatures become unverifiable, which is acceptable post-deletion).
- **Indexed + WORM.** AlloyDB for fast forensics; Cloud Storage Bucket Lock for the auditor.
- **Cheap.** Avoids QLDB (EOL) and blockchain overkill.

## Alternatives considered

- **AWS QLDB.** End-of-life as of mid-2025.
- **Blockchain (private chain).** Operational overhead, no real benefit over HMAC chain for our threat model.
- **Kafka with retention.** No native WORM guarantees; Kafka retention is configurable, not locked.

## Consequences

- `packages/audit-chain` implements the hash chain primitive (see `packages/audit-chain/src/index.ts`).
- Chain verification job runs daily; mismatch → P0 alert.
- Bucket Lock retention policy LOCKED in Terraform (irreversible; covers PDPL, GDPR, UAE Federal Law No. 32 of 2021 7-year requirement).
