# Threat model — `services/policy-engine`

**Phase:** Phase 0
**Owner:** Lead Engineer
**Last reviewed:** 2026-05-21

## Scope

Authorises every side-effecting tool call from every agent and every privileged action from every user. Hosts OPA decision endpoints, approval lifecycle, dual-control workflow.

## Trust boundaries

- **services ↔ policy-engine** (mTLS, gRPC).
- **policy-engine ↔ Cloud Storage** (read signed Rego bundles).
- **policy-engine ↔ AlloyDB** (approval state).
- **policy-engine ↔ Cloud KMS** (verify bundle signature).

## STRIDE

### Spoofing

| Threat | Mitigation |
|---|---|
| Malicious agent claims another agent's identity | SPIFFE ID required; service identity asserted in mTLS cert |
| Forged Rego bundle | Bundle signed by platform Cloud KMS key; load fails on signature mismatch |

### Tampering

| Threat | Mitigation |
|---|---|
| Modify a tenant's policy to weaken floor | Floor policy enforced as immutable platform layer; tenant overlays evaluated against floor and rejected if they would relax it |
| Modify an in-flight approval to bypass dual-control | Approval state transitions are append-only events; current state derived; tampering attempts produce audit anomaly |
| Race condition: two approvals to the same action treated as dual | Idempotency on `(tenant, action_id, approver_user)`; second approval by the same user is no-op |

### Repudiation

| Threat | Mitigation |
|---|---|
| Operator denies approving a payment | Approval recorded with WebAuthn assertion / TOTP timestamp; audit event includes signed_hash |

### Information disclosure

| Threat | Mitigation |
|---|---|
| Decision logs leak tenant secrets through policy input | Secrets never passed as policy input; PII redacted before logging |

### Denial of service

| Threat | Mitigation |
|---|---|
| Hot-path latency spike from bundle reload | Bundles loaded in background; old bundle kept active until verify succeeds; rollback on failure |
| Floods of `decide` calls | Local in-process OPA library mode (no network); per-tenant rate limit if used as sidecar |

### Elevation of privilege

| Threat | Mitigation |
|---|---|
| Agent calls `decide` with attacker-controlled `actor` | Caller identity from mTLS SPIFFE ID overrides claimed actor; mismatch = audit + 403 |
| Bypass policy-engine via direct service-to-service call | `banking`, `tax`, etc. require a `decision_id` parameter for every side-effecting RPC; absent or stale `decision_id` rejects |

## Open issues

- [ ] OPA sidecar vs in-process WASM trade-off — finalise before first agent ships (Phase 1).
