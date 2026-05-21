# Finn — Phase 1 Scope Narrowing Design

**Date:** 2026-05-21
**Author:** Lead Engineer (brainstorming session with founder)
**Status:** Design — awaiting founder review before implementation planning
**Supersedes (in part):** `finn-architecture-plan-v1.md` v1.1 — the full-platform plan is preserved as long-term vision; this spec is current scope.
**Next step on approval:** Invoke `writing-plans` to produce the step-by-step implementation plan for the refactor PR.

---

## 0. TL;DR

Finn v1.1 specified an autonomous finance operator with 7 specialist agents (Books, Receivables, Payables, Treasury, Tax & Compliance, Cost Intelligence, CFO) across 5 regions (UAE, India, EU, UK, SG). That scope is too wide to be A+ at any one thing.

**Phase 1 narrows Finn to one product, one wedge, one geography:**

> **A read-only AI CFO for UAE SMEs that plugs into their existing accounting software (Zoho / Xero / QuickBooks) and bank feed (Lean) and answers the founder's hardest questions about their business — with cited evidence and proactive alerts. No money movement. No tax filing. No bookkeeping replacement.**

This deletes ~70% of the v1.1 architecture from Phase 1 scope:

| Cut | v1.1 | Phase 1 |
|---|---|---|
| First-class services | 12 | 10 |
| Specialist agents | 7 | 1 (CFO only) |
| Regions | 5 | 1 (UAE) |
| Heavyweight infra (Temporal, GKE, Vault+HSM, OPA, multi-region VPC-SC) | 5 | 1 (single-region VPC-SC) |
| Write-side integrations | many | zero |
| Day-1 compliance scope | SOC 2 + ISO + UAE PDPL + India DPDP + GDPR | UAE PDPL + SOC 2 Type I roadmap |

Deferred v1.1 work (AR collection, e-invoicing, AP, treasury, tax filing, multi-region) returns on a named rung of `docs/finn-roadmap.md`. Nothing is lost — everything is scheduled.

---

## 1. Product Definition

### 1.1 Positioning

> *"Finn is the AI CFO that reads everything your business already runs on — Zoho/Xero/QuickBooks + your bank — and tells you what's actually happening with your money, before you ask."*

### 1.2 The Four Jobs Finn Does at Phase 1

1. **Answer questions.** Runway, AR aging, expense breakdowns, cash variance, anomaly explanation — all answered with structured citations to source rows.
2. **Surface anomalies proactively.** Daily digest + real-time alerts on unusual spend, missing invoices, slipping AR, FX losses, double payments, duplicate vendors, bank-to-books variance.
3. **Forecast cash and runway.** 13-week rolling cash forecast built deterministically from ledger + recurring patterns + invoice aging. The LLM *narrates*, never *computes*.
4. **Brief the founder.** Monday morning digest, end-of-month close summary, before-investor-call report — generated, never hand-assembled.

### 1.3 What Finn IS NOT (Phase 1)

| Not this | Why |
|---|---|
| A bookkeeping replacement | Zoho/Xero/QB do this; Finn reads from them. |
| A payment system | No money movement. No HSM-Vault. |
| A tax filing engine | Deferred to Rung 3 (e-invoicing). |
| A general-purpose CFO chatbot | Scoped to *this* tenant's *this* business, with citations. |
| Multi-region | UAE only. AED. FTA. PDPL. |
| Multi-entity | One legal entity per tenant. |
| White-label / API-first | UI product. APIs come later if customers ask. |

### 1.4 "Best in the World" Acceptance Bars

1. **Answer accuracy ≥ 98%** on a fixed 200-question evaluation set, with citation on every answer.
2. **Time-to-first-insight < 10 minutes** from signup (connect Zoho + bank → first useful answer).
3. **Founder-grade daily digest:** target ≥ 60% open + ≥ 30% click-through on cited rows on a 50-tenant pilot.

---

## 2. Architecture Deltas vs v1.1

### 2.1 KEEP (simplified)

`web`, `api-gateway`, `identity` (WorkOS), `cfo-orchestrator` (amplified), `document` (OCR), `audit` (append-only, hash-chained), `notify` (email + WhatsApp), AlloyDB + RLS, pgvector, Cloud Storage + CMEK, Cloud KMS + Secret Manager, Anthropic SDK (Opus / Sonnet / Haiku), OpenTelemetry + Cloud Logging, audit-chain Bucket Lock mirror.

### 2.2 DELETE (not in Phase 1, not on any rung as separate services)

- `ledger` service — Finn does not own the ledger; reads from external accounting.
- `banking` writes — read-only via Lean only; absorbed into `connectors`.
- `tax` service — deferred to Rung 3.
- `policy-engine` (OPA) — Phase 1 authorization is inline TS; OPA returns at Rung 3.
- `agent-workers` GKE Autopilot pool — Phase 1 uses Cloud Tasks; Temporal returns at Rung 3.
- HashiCorp Vault + Cloud HSM — no banking write or tax credentials at Phase 1; returns at Rung 3.
- 4 of 5 regions (India, EU, UK, SG) — UAE only.
- Cross-region control plane — not needed.
- Multi-entity per tenant — one legal entity per tenant.
- Approval workflows for money — no money actions at Phase 1.

### 2.3 DEFER (named return rung in `finn-roadmap.md`)

- Rung 2 (AR Collection): payment.recordReceipt, invoice-aging nudges, predictive payment-date model, write-back to accounting, minimal approval gate, idempotency dedupe.
- Rung 3 (E-invoicing): OPA, Vault+HSM, Temporal, step-up auth (WebAuthn/TOTP), VPC-SC egress expansion for FTA endpoints.
- Rung 4 (AP + Treasury): outbound payments, FX, sweeps.
- Rung 5+ (Geo expansion): India, KSA, EU, UK, SG; multi-entity.

### 2.4 NEW (added because of the narrowing)

- `connectors` service — wraps Zoho Books, Xero, QuickBooks, Lean (read-only). Replaces v1.1's `banking` and absorbs accounting integrations.
- `finance-graph` service — normalization + pgvector index, builds the per-tenant finance graph from connector data.
- `insights` engine — deterministic anomaly detection, runway, AR aging, 13-week cash forecast. **No LLM.**
- `eval-harness` (CI-only) — 200-question fixed-answer set; blocks merge on regression.
- Per-tenant "finance graph" snapshot in pgvector + Postgres — materialised view of the SME's full finance state.

### 2.5 Architecture in One Paragraph (v2.0)

> Single-region (UAE) TypeScript monorepo on GCP. Ten Cloud Run services. One AlloyDB cluster with per-tenant RLS, pgvector for semantic search over the per-tenant finance graph, one Cloud Storage bucket per environment with per-tenant CMEK keyrings. Read-only OAuth connectors to Zoho/Xero/QuickBooks + Lean. Anthropic Claude (Sonnet 4.6 default, Opus for hard questions, Haiku for classification) via the Anthropic SDK. No Temporal, no GKE, no Vault, no HSM, no OPA, no policy-engine-for-money, no banking writes, no tax submission. Per-tenant CMEK + crypto-shred satisfies UAE PDPL. SOC 2 Type I in month 9, Type II in month 15.

---

## 3. Services Topology + Data Flow

### 3.1 Service Inventory (10 services, all Cloud Run)

| # | Service | Responsibility | Owned tables |
|---|---|---|---|
| 1 | `web` | Next.js 16 App Router. RSC-only. Streaming chat UI. Cited-answer rendering. | none |
| 2 | `api-gateway` | Single public ingress. JWT verify, rate limit, Zod schema enforce, tenant resolution. | none |
| 3 | `identity` | WorkOS wrapper. Users, tenants, MFA, sessions. | `users`, `tenants`, `sessions` |
| 4 | `connectors` | OAuth + sync for all external read sources (Zoho / Xero / QuickBooks / Lean). | `connections`, `sync_runs`, `external_*` mirror tables |
| 5 | `finance-graph` | Builds + maintains the normalized per-tenant finance graph + pgvector index. | `accounts`, `journal_entries`, `journal_lines`, `customers`, `vendors`, `invoices`, `bills`, `bank_transactions`, `embeddings` |
| 6 | `insights` | Deterministic engine. Runway, AR aging, anomalies, 13-week cash forecast. | `metrics_snapshots`, `anomalies`, `forecasts` |
| 7 | `cfo-orchestrator` | Conversational AI CFO. LLM-backed. Reads from `finance-graph` + `insights`. Streams answers with citations. Generates digests. | `conversations`, `messages`, `digests` |
| 8 | `audit` | Append-only audit log writer + chain verifier. | `audit_events` + GCS Bucket Lock mirror |
| 9 | `notify` | Email + WhatsApp delivery for digests + critical anomaly alerts. | `notification_log` |
| 10 | `document` | Upload + OCR for receipts / invoices the founder shares in chat. | `documents`, OCR text stored alongside |

Supporting: AlloyDB Postgres 16 (pgvector), Cloud Storage, Cloud Tasks (replaces Temporal), Cloud Scheduler, Secret Manager, Cloud KMS, single-region UAE VPC-SC perimeter.

### 3.2 Service Boundaries

1. **Single writer per table.** No service writes outside its owned tables.
2. **No service-to-service calls except via typed contracts** (gRPC internal, JSON+Zod at edge).
3. **`cfo-orchestrator` cannot call `connectors` directly.** It reads from `finance-graph` (normalized) and `insights` (computed). LLM tool calls cannot trigger external syncs or writes — even if the model emits such a call, the tool catalog does not expose it.
4. **All LLM tool calls are read-only at Phase 1.** No exception. Tool catalog has zero side-effecting tools.

### 3.3 LLM Tool Catalog (10 tools, all read-only)

| Tool | Returns |
|---|---|
| `finance.searchTransactions(filter)` | Bank txn rows with citations |
| `finance.getRunway()` | Months of runway + computed inputs |
| `finance.getCashForecast(horizon_days)` | 13-week forecast from `insights` |
| `finance.getAccountBalance(account_code, as_of)` | Balance + source journals |
| `finance.getInvoiceAging()` | AR aging buckets |
| `finance.getBillAging()` | AP aging buckets |
| `finance.getExpenseBreakdown(period, group_by)` | Categorised spend |
| `finance.getAnomalies(period)` | Anomalies surfaced by `insights` |
| `finance.semanticSearch(query, scope)` | pgvector search over chart of accounts, vendors, customers, journal memos |
| `document.getById(document_id)` | Document metadata + signed URL |

### 3.4 Canonical Data Flow — "What's my runway?"

```
Founder types in web chat
    │
    ▼
web (RSC streaming) ──► api-gateway
                          │ verify JWT, resolve tenant, rate-limit
                          ▼
                        cfo-orchestrator
                          │ load conversation, attach system prompt
                          │ classify intent (Haiku) → "runway_question"
                          │ call Sonnet 4.6 with tool catalog
                          │       │
                          │       ▼ LLM emits: finance.getRunway()
                          │ validate Zod schema, policy-check (tenant scope)
                          ▼
                        finance-graph ──► insights
                                            │ deterministically compute:
                                            │   cash_today
                                            │   − burn_rate(90d trailing)
                                            │   + expected_AR_collections
                                            │   − scheduled_AP
                                            │ → months_of_runway
                                            ▼
                                          returns { months: 7.2, ... }
                          ◄────────── result
                          │ LLM narrates with the numbers
                          │ (LLM never invents numbers — only narrates)
                          ▼
                        stream back to web with cited sources
                          │
                          ▼
                        audit: log every prompt, tool call, response (async)
```

**Invariant: numbers come from `insights`, narrative comes from the LLM.** This is the trust contract that lets us claim ≥ 98% accuracy.

### 3.5 Connector Sync Flow (background)

Cloud Scheduler → `connectors` (every 15 min for Lean, 30 min for accounting) → raw mirror tables → Pub/Sub `sync_complete` → `finance-graph` normalize + re-embed → Pub/Sub `graph_updated` → `insights` recompute affected metrics + detect anomalies → `notify` push on critical anomalies.

### 3.6 Daily Digest Flow (proactive)

Cloud Scheduler (08:00 UAE per-tenant timezone) → `cfo-orchestrator.generateDigest(tenant_id)` → pull yesterday's anomalies + AR changes + runway delta → Sonnet 4.6 narration → write to `digests` → `notify` (email + WhatsApp).

### 3.7 Authorization

- **RBAC** at tenant level: `Owner`, `Admin`, `Member`, `Viewer`.
- **RLS** at DB: identical pattern to v1.1; adversarial cross-tenant CI test mandatory.
- **No OPA, no ABAC, no policy engine service.** Inline TS middleware in `api-gateway` + `cfo-orchestrator`.
- **No step-up auth at Phase 1.** Returns at Rung 3 (e-invoicing submission).

### 3.8 Top-3 Risks (re-shaped for Phase 1)

1. **Wrong answer with confidence.** LLM narrates over wrong inputs → bad founder decision. *Mitigation: deterministic computation in `insights`, citations on every answer, eval-harness blocks regressions ≥ 98%.*
2. **Cross-tenant leak via RLS gap.** Same risk as v1.1, same mitigation: forced RLS + adversarial CI + connection role with `NOBYPASSRLS`.
3. **Connector token theft → external account compromise.** OAuth tokens in Secret Manager with per-tenant CMEK envelope encryption. Read scopes only. Rotation on every refresh. Audit on every connector use.

The v1.1 top-3 risks (prompt-injection moving money, RLS leak, wrong tax filing) reduce to one (RLS) at Phase 1, because we don't move money and don't file taxes. "Wrong answer" replaces them as the new #1.

### 3.9 Compliance Surface

- UAE PDPL: lawful basis recorded, data subject rights (export + delete) via async jobs, 72h breach notification, DPO appointed.
- Residency: `me-central1` (Doha) or `me-central2` (Dammam) — resolve in ADR-016 before Rung 1 start.
- Anthropic egress: VPC-SC egress allow-list for `api.anthropic.com` only.
- SOC 2 Type I month 9, Type II month 15.

---

## 4. Roadmap Ladder

### Rung 0 — Foundations (M0–M1, in progress per DEVLOG)

Repo, monorepo (pnpm + Turborepo), Biome, TS strict, GCP project skeleton, AlloyDB dev cluster, GitHub Actions with Workload Identity Federation, signed commits, lefthook, gitleaks, base auth (WorkOS), one Cloud Run service deployed end-to-end with mTLS to AlloyDB.

**Exit gate:** "Hello, tenant" round-trips `web → api-gateway → identity → AlloyDB` with RLS enforced and adversarial cross-tenant CI test green.

### Rung 1 — Phase 1: Read-Only AI CFO (M2–M5)

In scope: Zoho/Xero/QB OAuth + sync, Lean read-only feed, `finance-graph` normalization + pgvector, `insights` engine (runway, AR aging, expense breakdown, simple anomalies), `cfo-orchestrator` with the 10 read-only tools, daily digest (email + WhatsApp), web chat with streaming + citations, eval-harness (200-question set, CI-gated), UAE PDPL data subject rights.

Out of scope: AR Collection actions, e-invoicing, any writes, payroll, treasury, AP, payments, multi-region, multi-entity, KSA, India, Tally, Odoo.

Pilot: 10–20 hand-picked existing Finanshels customers.

**Exit gate (all must hit):**
- ≥ 98% accuracy on the 200-question eval set.
- 10+ active tenants using Finn ≥ 3×/week.
- ≥ 60% digest open rate on a 50-tenant pilot.
- Zero P0 incidents for 60 consecutive days.
- SOC 2 Type I controls designed and documented.

### Rung 2 — Phase 2: AR Collection (M6–M9)

In scope: AR nudge engine (WhatsApp + email), payment-date prediction (GBM model, not LLM), first **outbound writes** = mark-invoice-paid in Zoho/Xero/QB, tenant-configurable approval gates, cash-collected dashboard.

Re-introduced from v1.1: minimal TS authorization module for writes (still not OPA), minimal `Approval` table, idempotency dedupe table.

Out of scope: outbound bank payments, tax filing, AP automation, multi-region.

**Exit gate:**
- DSO reduction ≥ 15% on pilot cohort vs their own baseline.
- Zero unauthorized writes to external accounting (verified by reconciliation job).
- ≥ 90% of draft nudges approved without edit.

### Rung 3 — Phase 3: E-Invoicing Compliance (M10–M14)

In scope: UAE FTA Phase 1 (B2G) e-invoicing — PINT-UAE schema generator, ASP / accredited tax-agent partnership, submission workflow with approval + step-up auth, submission receipt + chain-of-custody audit, failure-mode handling.

Re-introduced from v1.1: **OPA / Rego policy engine** (sidecar), **HashiCorp Vault + Cloud HSM** (FTA credentials), **Temporal** (filing workflows), **step-up auth (WebAuthn / TOTP)**, **VPC-SC egress allow-list expanded** for FTA endpoints.

Out of scope: B2B e-invoicing (FTA Phase 2, 2027), KSA ZATCA, multi-entity per tenant.

**Exit gate:**
- 100 successful FTA submissions in production, zero rejected for our error.
- SOC 2 Type II report issued.
- ISO 27001 audit started (target M18).

### Rung 4 — Phase 4: AP + Treasury (M15+)

Original v1.1 "autonomous finance operator" surface returns: AP automation, vendor payment via Lean writes, FX, treasury sweeps. The full v1.1 architecture is justified now because trust has been earned.

### Rung 5 — Phase 5+: Geo Expansion

Multi-region, multi-entity, KSA (ZATCA), India (Setu + GSTN), EU (Plaid + HMRC paths), GCC. Only after UAE is a B+ profitable business with paying SOC 2 Type II compliance moat.

### Discipline rules

1. **No rung jumping.** Don't start Rung 2 work in Rung 1.
2. **Exit gates are quantitative, not vibes.**
3. **Every deferred v1.1 piece has a named return rung.** Temporal → Rung 3. Vault+HSM → Rung 3. OPA → Rung 3. Multi-region → Rung 5. `finn-platform-vision.md` is the registry; `finn-roadmap.md` is the schedule.

---

## 5. Refactor Plan (the "how")

### 5.1 Doc Refactor (Approach C: split altitudes)

| Action | Source | Target | Reason |
|---|---|---|---|
| Rename | `finn-architecture-plan-v1.md` | `docs/finn-platform-vision.md` | Old plan becomes long-term north star, not current scope. Header banner: "Status: long-term vision. Not current scope. See `docs/finn-phase-1-product.md`." |
| Create | — | `docs/finn-phase-1-product.md` | The narrow product spec (§1–§3 of this doc, productised). |
| Create | — | `docs/finn-roadmap.md` | The rung ladder + exit gates + return-rung registry. |
| Update | `README.md` | same | Top-of-file points at `finn-phase-1-product.md`. |
| Update | `DEVLOG.md` | same | New entry: "v2.0 scope narrowing — Phase 1 = read-only AI CFO." |

### 5.2 ADR Refactor

| ADR | Action |
|---|---|
| ADR-001 typescript-node-backbone | KEEP |
| ADR-002 postgres-rls-tenancy | KEEP |
| ADR-003 temporal-agent-workflows | **SUPERSEDED** by ADR-017 |
| ADR-004 opa-policy-engine | **SUPERSEDED** by ADR-018 |
| ADR-005 audit-hash-chain | KEEP |
| ADR-006 claude-primary-llm | KEEP |
| ADR-007 gcp-over-aws | KEEP |
| ADR-008 region-sharded-control-plane | **SUPERSEDED** by ADR-019 |
| ADR-009 workos-auth | KEEP |
| ADR-010 per-tenant-cmek | KEEP |
| ADR-011 no-money-without-human | KEEP |
| ADR-012 tax-deterministic-numbers | KEEP, promoted to general principle |
| ADR-013 one-service-per-integration-class | KEEP (now applied to `connectors`) |
| ADR-014 pre-commit-mandatory | KEEP |
| ADR-015 nextjs-app-router | KEEP |
| ADR-016 uae-region-pending | KEEP — resolve to `me-central1` or `me-central2` before Rung 1 |
| **NEW ADR-017** | Cloud Tasks at Phase 1, Temporal deferred to Rung 3 |
| **NEW ADR-018** | Inline TS authorization at Phase 1, OPA deferred to Rung 3 |
| **NEW ADR-019** | UAE single-region at Phase 1, multi-region deferred to Rung 5 |
| **NEW ADR-020** | Read-only at Phase 1: Finn plugs into Zoho/Xero/QB/Lean, does not own the ledger |
| **NEW ADR-021** | Deterministic-numbers + LLM-narrative split is the trust contract |

### 5.3 Service Refactor

| Service on disk | Action |
|---|---|
| `services/web` | KEEP, refactor for streaming chat + citation rendering |
| `services/identity` | KEEP |
| `services/audit` | KEEP |
| `services/cfo-orchestrator` | KEEP, amplify — absorbs tool catalog from §3 |
| `services/ledger` | **DELETE** |
| `services/books-agent` | **DELETE** |
| `services/policy-engine` | **DELETE** |
| — | CREATE `services/api-gateway` (TODO during `writing-plans`: confirm it's not already living inside `web` per ADR-015) |
| — | CREATE `services/connectors` |
| — | CREATE `services/finance-graph` |
| — | CREATE `services/insights` |
| — | CREATE `services/notify` |
| — | CREATE `services/document` (decision: in Phase 1, founder-uploaded receipts/invoices are core to the chat experience; ship it at launch, not deferred) |

### 5.4 Packages + Prompts

| Path | Action |
|---|---|
| `packages/audit-chain` | KEEP |
| `packages/llm-client` | KEEP, extend with the 10 read-only tool schemas |
| `packages/seed-data` | KEEP, repurpose for Phase 1 mock Zoho/Xero responses |
| `packages/types` | KEEP, prune `Ledger`, `JournalEntry-as-write`, `Payment`, `Filing`, `Approval` from default exports (move to `@finn/types/vision`) |
| `prompts/books` | **DELETE** |
| `prompts/cfo` | KEEP |
| — | CREATE `prompts/insights-narrator` |
| — | CREATE `prompts/digest-author` |

### 5.5 Threat Models

| File | Action |
|---|---|
| `docs/threat-models/identity.md` | KEEP, prune step-up sections |
| `docs/threat-models/audit.md` | KEEP |
| `docs/threat-models/ledger.md` | **DELETE** (move content to `finn-platform-vision.md` appendix) |
| `docs/threat-models/policy-engine.md` | **DELETE** (move content to `finn-platform-vision.md` appendix) |
| — | CREATE `docs/threat-models/connectors.md` |
| — | CREATE `docs/threat-models/cfo-orchestrator.md` |

### 5.6 Infra Refactor

| Item | Action |
|---|---|
| Terraform for GKE Autopilot | DEFER (Rung 3) |
| Terraform for HashiCorp Vault + Cloud HSM | DEFER (Rung 3) |
| Terraform for multi-region | DEFER (Rung 5) |
| Terraform for VPC Service Controls | KEEP, simplified to single UAE perimeter |
| Terraform for AlloyDB | KEEP |
| Terraform for Cloud Run × 8 services | KEEP / EXPAND |
| Cloud Tasks + Cloud Scheduler | NEW |

### 5.7 CI Refactor

| Check | Phase 1 |
|---|---|
| Adversarial cross-tenant RLS test | required |
| Adversarial prompt-injection test | required (more critical — it's the only safety boundary) |
| **Eval-harness regression test** | **NEW, required on prompt or model change** |
| **Reconciliation test (Finn vs Zoho/Xero/QB ground truth)** | **NEW, required for any connector change** |
| Lint, type, unit, integration, SAST, SCA, secret, IaC, SBOM, license, DAST | all required (carried from v1.1) |

### 5.8 Execution Order

The refactor is its own mini-project. Single PR. Sequence:

1. Doc split: rename v1.1 → `finn-platform-vision.md`; create `finn-phase-1-product.md` + `finn-roadmap.md`. Update README.
2. New ADRs 017–021 added; ADR-003/004/008 marked superseded.
3. DEVLOG entry for v2.0 scope narrowing.
4. Delete `services/ledger`, `services/books-agent`, `services/policy-engine`, `prompts/books`.
5. Delete `threat-models/ledger.md`, `threat-models/policy-engine.md` (after moving content).
6. Create empty skeletons for `connectors`, `finance-graph`, `insights`, `notify`.
7. Prune `packages/types` (move Ledger / Payment / Filing / Approval types to `@finn/types/vision`).
8. Add CI check skeletons: eval-harness + reconciliation.
9. Commit + push as single PR: `chore: v2.0 scope narrowing — Phase 1 = read-only AI CFO`.

The actual *building* of `connectors`, `finance-graph`, `insights`, the tool catalog, etc., is the implementation work that follows — produced as a step-by-step plan by `writing-plans`.

---

## 6. Acceptance for This Spec

This spec is accepted when the founder confirms:

1. The Phase 1 product definition in §1 matches Finn's intent.
2. The architecture deltas in §2 (kept / deleted / deferred / new) are correct.
3. The services topology + data flow in §3, including the 10 read-only LLM tools, are correct.
4. The rung ladder in §4 with its exit gates is the right sequence.
5. The refactor plan in §5 — including the hard deletes, the ADR supersessions, and the single-PR execution — is approved.

On acceptance, the next action is to invoke `writing-plans` to produce the implementation plan for the refactor PR.
