# Finn — Roadmap (Rung Ladder)

**Status:** Authoritative schedule for re-introducing v1.1 capabilities deferred from Phase 1.
**Accepted:** 2026-05-21
**Sources:** [`finn-phase-1-product.md`](./finn-phase-1-product.md) (current scope) · [`finn-platform-vision.md`](./finn-platform-vision.md) (long-term north star) · [design spec](./superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md) §4

---

## 0. The Three Discipline Rules

1. **No rung jumping.** Don't start Rung 2 work in Rung 1, even if it feels "easy." The whole point of narrowing is sequencing.
2. **Exit gates are quantitative, not vibes.** Each rung has hard numbers below. If we don't hit them, we don't advance — we fix.
3. **Every deferred v1.1 piece has a named return rung.** See §7 below.

---

## 1. Rung 0 — Foundations (M0–M1, in progress per [`DEVLOG.md`](../DEVLOG.md))

**Scope:** Repo, monorepo (pnpm + Turborepo), Biome, TS strict, GCP project skeleton, AlloyDB dev cluster, GitHub Actions with Workload Identity Federation, signed commits, lefthook pre-commit, gitleaks, base auth (WorkOS), one Cloud Run service deployed end-to-end with mTLS to AlloyDB.

**Exit gate:** "Hello, tenant" round-trips `web → api-gateway → identity → AlloyDB` with RLS enforced and the adversarial cross-tenant CI test green.

---

## 2. Rung 1 — Phase 1: Read-Only AI CFO (M2–M5)

**Scope:**
- Connectors: Zoho Books OAuth + sync (priority #1 — most UAE SMEs use Zoho). Xero second. QuickBooks third.
- Lean read-only bank feed integration.
- `finance-graph` normalization + pgvector embeddings.
- `insights` engine: runway, AR aging, expense breakdown, simple anomaly rules (off-hours large txn, new payee + large amount, AR slipping past 60d, duplicate payments).
- `cfo-orchestrator` with the 10 read-only tools from [`finn-phase-1-product.md`](./finn-phase-1-product.md) §3.
- Daily digest via email + WhatsApp.
- Founder-facing web chat with streaming + citations.
- **Eval-harness:** 200-question fixed-answer set, gated in CI.
- UAE PDPL: data subject export + delete jobs; DPO appointed.

**Out of scope:** AR Collection actions, e-invoicing, any writes, payroll, treasury, AP, payments, multi-region, multi-entity, KSA, India, Tally, Odoo.

**Pilot:** 10–20 hand-picked existing Finanshels customers. Direct feedback loop. NPS measured monthly.

**Exit gate (ALL must hit before Rung 2):**
- ≥ 98% accuracy on the 200-question eval set.
- 10+ active tenants using Finn ≥ 3×/week.
- ≥ 60% digest open rate on a 50-tenant pilot.
- Zero P0 incidents (cross-tenant leak, wrong-answer-shipped, data loss) for 60 consecutive days.
- SOC 2 Type I controls designed and documented.

---

## 3. Rung 2 — Phase 2: AR Collection Layer (M6–M9)

**Scope:** Finn moves from observer to actor — but only in the lowest-risk action lane.

- **AR nudge engine.** Finn drafts collection messages (WhatsApp + email) at the right cadence for each invoice's aging stage. Founder approves; Finn sends.
- **Payment-date prediction.** ML-light model (gradient-boosted, **not LLM**) per-customer predicts when a given invoice will actually be paid.
- **Write-back to accounting.** When Finn observes a receipt, it can mark the invoice paid in Zoho/Xero/QB — Finn's **first outbound write**. Idempotency keys mandatory.
- **Tenant-configurable approval gates.** "Auto-send reminders < AED 20k. Above that, ask me first."
- **Cash-collected dashboard.** Real $-impact measurement: "Finn collected AED 1.4M faster than your baseline this month."

**What gets re-introduced from v1.1 platform vision:**
- A *minimal* policy module (still NOT OPA — just a typed TS module) to gate the new write actions per tenant config.
- A *minimal* approval workflow table (`Approval` from v1.1 §2).
- Idempotency dedupe table (was reserved in v1.1 §6).

**Out of scope:** Outbound bank payments, tax filing, AP automation, multi-region.

**Exit gate:**
- AR Days Sales Outstanding (DSO) reduction ≥ 15% on pilot cohort vs their own baseline.
- Zero unauthorized writes to external accounting systems (verified by reconciliation job).
- ≥ 90% of draft nudges approved without edit (proxy for quality).

---

## 4. Rung 3 — Phase 3: E-Invoicing Compliance (M10–M14)

**Scope:** UAE FTA e-invoicing Phase 1 (B2G, mandatory July 2026 per current FTA roadmap).

- PINT-UAE schema generator from invoice data already in `finance-graph`.
- ASP / accredited tax-agent partnership (Finanshels' existing licensing may cover; legal counsel confirms).
- Submission workflow with approval + step-up auth (NIST 800-63B AAL2 minimum).
- Submission receipt storage + chain-of-custody audit.
- Failure-mode handling: FTA portal outage, schema rejection, late-submission penalties.

**What gets re-introduced from v1.1 platform vision (the heavy machinery returns):**
- **OPA / Rego policy engine** as a sidecar — filing rules are jurisdictional and will multiply.
- **HashiCorp Vault + Cloud HSM** (FIPS 140-2 Level 3) — we now hold FTA submission credentials.
- **Temporal** — filing workflows are long-running, deterministic, replayable.
- **Step-up auth (WebAuthn / TOTP)** — required before any submission.
- **VPC-SC egress allow-list expanded** for FTA endpoints.

**Out of scope:** B2B e-invoicing (FTA Phase 2, expected 2027), KSA ZATCA, multi-entity per tenant.

**Exit gate:**
- 100 successful FTA submissions in production, zero rejected for our error.
- SOC 2 Type II report issued.
- ISO 27001 audit started (target month 18).

---

## 5. Rung 4 — Phase 4: AP + Treasury (M15+)

The original v1.1 "autonomous finance operator" surface starts to return — but only after the trust has been earned at Rungs 1–3.

**Scope:**
- AP automation: bill OCR → 3-way match → approval routing → outbound payment via Lean.
- Treasury: cash sweeps, FX quoting, multi-currency forecasting.
- Receivables: payment receipt automation (deepening Rung 2 capability).

Now we *do* need the full v1.1 architecture — and it'll be ready because we built it incrementally, not all at once.

---

## 6. Rung 5+ — Geo Expansion (M18+)

Multi-region, multi-entity, KSA (ZATCA), India (Setu + GSTN), EU (Plaid + HMRC paths), GCC, SG (Plaid + IRAS). Only after UAE is a B+ profitable business with a paying SOC 2 Type II compliance moat.

---

## 7. Return-Rung Registry (Where Every Deferred v1.1 Piece Comes Back)

This is the authoritative answer to *"when does X from the platform vision return?"*

| v1.1 capability / piece | Returns at | Why then |
|---|---|---|
| AR Collection workflow (`receivables-agent` scope) | **Rung 2** | First low-risk write surface — proves the write path before money. |
| Minimal idempotency dedupe table | **Rung 2** | Needed for the first writes to external accounting. |
| Minimal `Approval` table | **Rung 2** | Tenant-configurable thresholds for AR nudges. |
| FTA e-invoicing | **Rung 3** | Regulatory deadline (UAE B2G July 2026). |
| OPA / Rego policy engine | **Rung 3** | Filing rules are jurisdictional and multiplying. |
| HashiCorp Vault on GKE + Cloud HSM (FIPS 140-2 L3) | **Rung 3** | FTA submission credentials require the higher bar. |
| Temporal | **Rung 3** | Long-running, replayable filing workflows. |
| GKE Autopilot pool (for Temporal workers) | **Rung 3** | Hosts Temporal. |
| Step-up auth (WebAuthn / TOTP, NIST 800-63B AAL2) | **Rung 3** | Required before any FTA submission. |
| Tax rules engine | **Rung 3** | Builds FTA filings deterministically. |
| `tax` service | **Rung 3** | Houses tax rules engine + FTA submission. |
| Outbound bank payments (`payments` writes) | **Rung 4** | AP + treasury require it; only after trust. |
| `payables-agent` scope (3-way match, approval routing) | **Rung 4** | AP automation. |
| `treasury-agent` scope (sweeps, FX) | **Rung 4** | Treasury. |
| Dual-approval workflows for large payments | **Rung 4** | Required by v1.1 §6 default policy floor. |
| `books-agent` Temporal workflows | **Not returning as a service.** | Finn plugs into Zoho/Xero/QB at Phase 1+; never re-owns the ledger. |
| `ledger` as a write-side service | **Not returning as a service.** | Same reason. |
| `cost-agent` (Cost Intelligence scope) | **Rung 4 or 5 — TBD** | Insight already covered by `insights` + `cfo-orchestrator` at Phase 1; deeper analysis once volume justifies. |
| India region (`asia-south1`) + Setu + GSTN | **Rung 5** | Geo expansion. |
| KSA region + ZATCA + SAMA | **Rung 5** | Geo expansion. |
| EU region (`europe-west1`) + Plaid UK + HMRC MTD | **Rung 5** | Geo expansion. |
| Singapore region + Plaid SG + IRAS | **Rung 5** | Geo expansion. |
| Multi-entity per tenant | **Rung 5** | Driven by larger customer ask, post-PMF. |
| Cross-region control plane | **Rung 5** | Needed only with multi-region. |
| India DPDP day-one compliance | **Rung 5** | Triggered by India tenants going live. |
| GDPR full compliance posture | **Rung 5** | Triggered by EU tenants going live. |
| Open API for partners | **Rung 4 or 5 — TBD** | Demand-driven. |

If a v1.1 capability is not in this registry, it is either:
- in the current Phase 1 scope (see [`finn-phase-1-product.md`](./finn-phase-1-product.md)), or
- has been intentionally retired (e.g., `ledger`-as-a-write-service, `books-agent`).

---

## 8. Cross-Reference

- The **why** behind each rung's scope, ordering, and gates → [design spec](./superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md) §4.
- The **what we're shipping right now** → [`finn-phase-1-product.md`](./finn-phase-1-product.md).
- The **eventual full architecture** → [`finn-platform-vision.md`](./finn-platform-vision.md).
- **DEVLOG entries** track the rung-by-rung execution in chronological order.
