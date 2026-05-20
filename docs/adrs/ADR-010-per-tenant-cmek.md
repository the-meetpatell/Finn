# ADR-010 — Field-Level Encryption with Per-Tenant CMEK Keyrings

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

High-sensitivity columns (bank credentials, government IDs, salary amounts, LLM prompt/response content of financial decisions) are encrypted with envelope encryption: a per-record data key, wrapped by a per-tenant CMEK in Cloud KMS. The per-tenant keyring is created at tenant onboarding.

## Why

- **Crypto-shred for deletion.** Destroy the tenant keyring; ciphertext remains but is unreadable. Satisfies GDPR Art. 17 + PDPL Art. 18 + DPDP §11 in a way that doesn't break audit-chain referential integrity.
- **Defense in depth** vs DB compromise.
- **Auditor-friendly.** Key access logged via Cloud Audit Logs.

## Consequences

- Tenant onboarding creates a Cloud KMS keyring `projects/{p}/locations/{region}/keyRings/tenant-{tenant_id}` with appropriate IAM.
- A small library in `packages/crypto` (future) wraps envelope encryption + key cache. Not in Phase 0 scope; will be added when first sensitive field lands.
