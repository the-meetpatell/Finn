# Threat model — `services/identity`

**Phase:** Phase 0
**Owner:** Lead Engineer
**Last reviewed:** 2026-05-21
**Status:** Initial. Re-review before any production tenant.

## Scope

Manages: tenants, users, sessions, MFA enrolment, role assignment, JWT issuance/verification (via WorkOS), SSO/SCIM integration, tenant region pinning, tenant export/delete jobs.

Out of scope: anything money-moving (other services); end-user UX (in `web`).

## Trust boundaries

- **Internet ↔ api-gateway ↔ identity** (TLS 1.3, then mTLS).
- **identity ↔ WorkOS** (HTTPS + signed webhooks).
- **identity ↔ AlloyDB** (Cloud SQL IAM auth or password in Secret Manager; mTLS).
- **identity ↔ Cloud KMS** (creates per-tenant CMEK keyring on tenant creation).

## STRIDE

### Spoofing

| Threat | Mitigation |
|---|---|
| Impersonate a user via stolen JWT | 15-min access TTL; refresh rotation; bound to device fingerprint + IP class; revocation list in Memorystore |
| Impersonate WorkOS webhook | Verify webhook signature with WorkOS secret in Secret Manager; reject on mismatch |
| Impersonate identity service to other services | SPIFFE ID + mTLS via GCP CAS; gateway-stamped headers re-verified downstream |

### Tampering

| Threat | Mitigation |
|---|---|
| Modify a user's role to escalate privilege | All role changes audited; high-sensitivity roles (Admin/Owner) require step-up auth + dual approval for first such grant in a tenant |
| Modify a tenant's home region post-creation | Tenant region field DB-locked after first transaction; change requires Owner step-up + audit event + 24h hold |
| Replay a stale session token | Refresh tokens single-use (rotate on use); access tokens nonce-validated against revocation list |

### Repudiation

| Threat | Mitigation |
|---|---|
| User denies an action | Every auth + admin event written to immutable audit chain via `audit` service |

### Information disclosure

| Threat | Mitigation |
|---|---|
| Leak of session token at rest | Refresh tokens stored as `argon2id` hashes only; access tokens never persisted server-side beyond revocation list metadata |
| Cross-tenant user enumeration | All "user not found" / "wrong password" responses indistinguishable; timing-safe compare |
| PII in logs | Pino redaction middleware strips email, name, IP, user-agent; only user-id and tenant-id retained in app logs |

### Denial of service

| Threat | Mitigation |
|---|---|
| Auth flood | Cloud Armor edge rate limit; per-IP throttle; per-account exponential backoff; CAPTCHA after N failures |
| Tenant signup flood (free tier abuse) | Email verification gate; reCAPTCHA Enterprise on signup |

### Elevation of privilege

| Threat | Mitigation |
|---|---|
| Role escalation via mass-assignment | Whitelist Zod schemas for every endpoint; role field never mass-assigned; explicit `assignRole` action with policy-engine check |
| Cross-tenant access via crafted JWT | `tnt` claim verified against subdomain + path tenant; mismatch returns 403 + audit; api-gateway also re-checks |
| `BYPASSRLS` accidentally granted to identity DB role | Terraform IAM module asserts role lacks `BYPASSRLS`; integration test verifies; CI fails on regression |

## Open issues

- [ ] WorkOS organization-to-tenant mapping for SSO: how do we prevent a malicious org admin from claiming a domain another tenant uses? (Tracked in Phase 0 Week 2.)
- [ ] Step-up auth for SMS fallback is disabled per NIST 800-63B; document customer-facing language.
