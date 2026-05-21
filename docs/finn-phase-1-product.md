# Finn — Phase 1 Product (current scope)

**Status:** Current build scope. Source of truth for what is being built.
**Plan version:** v2.0 (narrowing of v1.1 platform vision)
**Accepted:** 2026-05-21
**Design rationale:** [`superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md`](./superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md)
**Roadmap (Phase 2+):** [`finn-roadmap.md`](./finn-roadmap.md)
**Long-term vision (out of scope for Phase 1):** [`finn-platform-vision.md`](./finn-platform-vision.md)

---

## 0. TL;DR

Finn Phase 1 is **a read-only AI CFO for UAE SMEs that plugs into their existing accounting software (Zoho / Xero / QuickBooks) and bank feed (Lean) and answers the founder's hardest questions about their business — with cited evidence and proactive alerts.**

**No money movement. No tax filing. No bookkeeping replacement. UAE only.**

Everything cut from v1.1 — payments, AP, treasury, tax filing, multi-region, multi-entity, Books / Receivables / Payables / Treasury / Tax / Cost specialist agents — is **deferred, not deleted**. Each piece has a named return rung in [`finn-roadmap.md`](./finn-roadmap.md).

---

## 1. Product Definition

### 1.1 Positioning

> *"Finn is the AI CFO that reads everything your business already runs on — Zoho/Xero/QuickBooks + your bank — and tells you what's actually happening with your money, before you ask."*

### 1.2 The Four Jobs Finn Does

1. **Answer questions.** Runway, AR aging, expense breakdowns, cash variance, anomaly explanation — answered with structured citations to source rows.
2. **Surface anomalies proactively.** Daily digest + real-time alerts on unusual spend, missing invoices, slipping AR, FX losses, double payments, duplicate vendors, bank-to-books variance.
3. **Forecast cash and runway.** 13-week rolling cash forecast built deterministically from the data graph + recurring patterns + invoice aging. The LLM *narrates*, never *computes*.
4. **Brief the founder.** Monday morning digest, end-of-month summary, before-investor-call report — generated, never hand-assembled.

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

### 1.5 Beachhead

UAE SMEs already using Finanshels' bookkeeping service. 10–20 hand-picked pilot tenants. Direct feedback loop with the founder. NPS measured monthly.

---

## 2. Architecture in One Paragraph

> Single-region (UAE) TypeScript monorepo on GCP. **Ten Cloud Run services** (`web`, `api-gateway`, `identity`, `connectors`, `finance-graph`, `insights`, `cfo-orchestrator`, `audit`, `notify`, `document`). One AlloyDB Postgres 16 cluster with per-tenant RLS and pgvector for semantic search over the per-tenant finance graph. One Cloud Storage bucket per environment with per-tenant CMEK keyrings (PDPL crypto-shred). Read-only OAuth connectors to Zoho Books / Xero / QuickBooks + Lean (read-only bank feed). Anthropic Claude (Sonnet 4.6 default, Opus 4.7 for hard questions, Haiku 4.5 for classification) via the Anthropic SDK. **No Temporal, no GKE, no Vault, no HSM, no OPA, no policy-engine-for-money, no banking writes, no tax submission.** Per-tenant CMEK + crypto-shred satisfies UAE PDPL. SOC 2 Type I targeted month 9, Type II month 15.

### 2.1 Service Inventory

| # | Service | Responsibility | Owned tables |
|---|---|---|---|
| 1 | `web` | Next.js 16 App Router. RSC-only. Streaming chat UI. Cited-answer rendering. | none |
| 2 | `api-gateway` | Single public ingress. JWT verify, rate limit, Zod schema enforce, tenant resolution. | none |
| 3 | `identity` | WorkOS wrapper. Users, tenants, MFA, sessions. | `users`, `tenants`, `sessions` |
| 4 | `connectors` | OAuth + sync for all external read sources (Zoho / Xero / QuickBooks / Lean). | `connections`, `sync_runs`, `external_*` mirror tables |
| 5 | `finance-graph` | Builds + maintains the normalized per-tenant finance graph + pgvector index. | `accounts`, `journal_entries`, `journal_lines`, `customers`, `vendors`, `invoices`, `bills`, `bank_transactions`, `embeddings` |
| 6 | `insights` | Deterministic engine. Runway, AR aging, anomalies, 13-week cash forecast. **No LLM.** | `metrics_snapshots`, `anomalies`, `forecasts` |
| 7 | `cfo-orchestrator` | Conversational AI CFO. LLM-backed. Reads from `finance-graph` + `insights`. Streams answers with citations. Generates digests. | `conversations`, `messages`, `digests` |
| 8 | `audit` | Append-only audit log writer + chain verifier. | `audit_events` + GCS Bucket Lock mirror |
| 9 | `notify` | Email + WhatsApp delivery for digests + critical anomaly alerts. | `notification_log` |
| 10 | `document` | Upload + OCR for receipts / invoices the founder shares in chat. | `documents` |

Supporting: AlloyDB Postgres 16 (pgvector), Cloud Storage, **Cloud Tasks** (replaces Temporal), Cloud Scheduler, Secret Manager, Cloud KMS, single-region UAE VPC-SC perimeter.

### 2.2 Service Boundaries (invariants)

1. **Single writer per table.** No service writes outside its owned tables.
2. **No service-to-service calls except via typed contracts** (gRPC internal, JSON+Zod at edge).
3. **`cfo-orchestrator` cannot call `connectors` directly.** It reads from `finance-graph` (normalized) and `insights` (computed). LLM tool calls cannot trigger external syncs or writes — the tool catalog does not expose any side-effecting tool.
4. **All LLM tool calls are read-only at Phase 1. No exception.**

---

## 3. LLM Tool Catalog (10 tools, all read-only)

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

**Trust contract:** numbers come from `insights` (deterministic), narrative comes from the LLM. The LLM never invents numbers — only narrates them. This is the invariant that lets us claim ≥ 98% accuracy.

---

## 4. Canonical Data Flow — "What's my runway?"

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
                          ▼
                        stream back to web with cited sources
                          │
                          ▼
                        audit: log every prompt, tool call, response (async)
```

### 4.1 Connector Sync Flow (background)

Cloud Scheduler → `connectors` (every 15 min for Lean, 30 min for accounting) → raw mirror tables → Pub/Sub `sync_complete` → `finance-graph` normalize + re-embed → Pub/Sub `graph_updated` → `insights` recompute affected metrics + detect anomalies → `notify` push on critical anomalies.

### 4.2 Daily Digest Flow (proactive)

Cloud Scheduler (08:00 UAE per-tenant timezone) → `cfo-orchestrator.generateDigest(tenant_id)` → pull yesterday's anomalies + AR changes + runway delta → Sonnet 4.6 narration → write to `digests` → `notify` (email + WhatsApp).

---

## 5. Authorization

- **RBAC** at tenant level: `Owner`, `Admin`, `Member`, `Viewer`.
- **RLS** at DB: identical pattern to v1.1 platform vision; adversarial cross-tenant CI test mandatory.
- **No OPA, no ABAC, no policy engine service.** Inline TS middleware in `api-gateway` + `cfo-orchestrator`. OPA returns at Rung 3 (e-invoicing) per [ADR-018](./adrs/ADR-018-inline-authz-phase-1.md).
- **No step-up auth at Phase 1.** Returns at Rung 3 (e-invoicing submission).

---

## 6. Top-3 Risks at Phase 1

1. **Wrong answer with confidence.** LLM narrates over wrong inputs → bad founder decision. *Mitigation: deterministic computation in `insights`, citations on every answer, eval-harness blocks regressions ≥ 98%.*
2. **Cross-tenant leak via RLS gap.** Same risk as v1.1 platform vision, same mitigation: forced RLS + adversarial CI + connection role with `NOBYPASSRLS`.
3. **Connector token theft → external account compromise.** OAuth tokens in Secret Manager with per-tenant CMEK envelope encryption. Read scopes only. Rotation on every refresh. Audit on every connector use.

The v1.1 top-3 risks (prompt-injection moving money, RLS leak, wrong tax filing) reduce to one (RLS) at Phase 1, because we don't move money and don't file taxes. "Wrong answer" replaces them as the new #1.

---

## 7. Compliance Surface (Phase 1)

- **UAE PDPL day-one:** lawful basis recorded, data subject rights (export + delete) via async jobs, 72h breach notification, DPO appointed.
- **Residency:** `me-central1` (Doha) or `me-central2` (Dammam) — resolve in [ADR-016](./adrs/ADR-016-uae-region-pending.md) before Rung 1 start.
- **Anthropic egress:** VPC-SC egress allow-list for `api.anthropic.com` only.
- **SOC 2 Type I** controls designed by month 9; **Type II** report by month 15.

DPDP / GDPR are deferred to Rung 5 (geo expansion) per [ADR-019](./adrs/ADR-019-uae-single-region-phase-1.md).

---

## 8. Out-of-Scope Reminder

For each capability cut from v1.1, see [`finn-roadmap.md`](./finn-roadmap.md) for the rung at which it returns. **Nothing is lost; everything is scheduled.**

The full v1.1 architecture, threat models, OWASP / LLM-Top-10 mappings, and compliance roadmap are preserved in [`finn-platform-vision.md`](./finn-platform-vision.md) for future reference.
