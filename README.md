# Finn

**The AI CFO for UAE SMEs.**

Finn plugs into the SME's existing accounting software (Zoho / Xero / QuickBooks) and bank feed (Lean, read-only) and answers the founder's hardest questions about their business — with cited evidence and proactive alerts. No money movement, no tax filing, no bookkeeping replacement. UAE only.

> *"The AI CFO that reads everything your business already runs on, and tells you what's actually happening with your money, before you ask."*

## Status

**Plan v2.0 — Phase 1 (Rung 1): Read-Only AI CFO.** Narrowed scope accepted by founder on 2026-05-21.

Plan v1.1 (full-platform "autonomous finance operator" — 7 agents × 5 regions × money + tax) is **preserved as long-term vision**, not current scope. Every deferred capability has a named return rung in [`docs/finn-roadmap.md`](docs/finn-roadmap.md). Nothing is lost; everything is scheduled.

Current work is documented in [`DEVLOG.md`](DEVLOG.md).

## Start here (in order)

1. **[`docs/finn-phase-1-product.md`](docs/finn-phase-1-product.md)** — **current scope.** What is being built right now. The narrow Phase 1 product spec.
2. [`docs/finn-roadmap.md`](docs/finn-roadmap.md) — the rung ladder (Rung 0 foundations → Rung 1 read-only CFO → Rung 2 AR collection → Rung 3 e-invoicing → Rung 4 AP + treasury → Rung 5 geo expansion). Includes the return-rung registry for every deferred v1.1 capability.
3. [`docs/finn-platform-vision.md`](docs/finn-platform-vision.md) — long-term vision (full v1.1 plan). Reference, not roadmap. Read for the "where we're going," not "what's next."
4. [`docs/superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md`](docs/superpowers/specs/2026-05-21-finn-phase-1-narrowing-design.md) — design rationale for the v2.0 narrowing.
5. [`DEVLOG.md`](DEVLOG.md) — chronological work log. Newest entries at the bottom.
6. [`CONTRIBUTING.md`](CONTRIBUTING.md) — non-negotiable developer rules. Read **before** opening any PR.
7. [`DEPENDENCIES.md`](DEPENDENCIES.md) — proposed dependency manifest. Founder-approved before `pnpm install` runs.
8. [`docs/adrs/`](docs/adrs/) — Architecture Decision Records. One file per material decision.
9. [`docs/threat-models/`](docs/threat-models/) — per-component STRIDE threat models (written before each service is built).
10. [`docs/runbooks/`](docs/runbooks/) — operational runbooks (added as services come online).
11. [`docs/compliance/`](docs/compliance/) — compliance source citations, SOC 2 mapping, PDPL notes.

## Hard rules (the non-negotiables)

These apply to every contributor — human or AI — without exception. Full rules in [`CONTRIBUTING.md`](CONTRIBUTING.md).

1. **Plan before you build, secure before you ship, document before you commit.**
2. **No agent moves money without a human-approved policy or per-transaction confirmation.**
3. **No secrets in code, ever.** Pre-commit hooks (gitleaks) block secrets at commit time.
4. **No real banking, tax, or payment APIs in development.** Sandbox endpoints only.
5. **Every dependency is justified and explicitly approved** before install.
6. **Every AI-generated change is human-reviewed.** No auto-commit, no auto-merge.
7. **Every new agent capability gets a STRIDE threat model** before implementation.
8. **Flag uncertainty.** Never fabricate banking, tax, or compliance rules.

## Architecture (one-line, Phase 1)

Single-region (UAE) TypeScript monorepo on GCP. **Ten Cloud Run services** (`web`, `api-gateway`, `identity`, `connectors`, `finance-graph`, `insights`, `cfo-orchestrator`, `audit`, `notify`, `document`). One AlloyDB Postgres 16 cluster with per-tenant RLS + pgvector. Read-only OAuth connectors to Zoho / Xero / QuickBooks + Lean. Claude (Opus 4.7 / Sonnet 4.6 / Haiku 4.5) as the LLM. WorkOS for auth + MFA. Next.js 16 App Router (RSC only) for the web client. **No Temporal, no GKE, no Vault, no HSM, no OPA at Phase 1** — these return on later rungs (see [`docs/finn-roadmap.md`](docs/finn-roadmap.md)).

For the full long-term architecture (7 agents × 5 regions × money + tax), see [`docs/finn-platform-vision.md`](docs/finn-platform-vision.md).

## Repository layout

```
/                                       project root
├── README.md                           this file
├── CONTRIBUTING.md                     developer rules
├── DEVLOG.md                           chronological work log
├── DEPENDENCIES.md                     proposed dependency manifest
├── docs/
│   ├── finn-phase-1-product.md         current scope (Phase 1 spec)
│   ├── finn-roadmap.md                 rung ladder + return-rung registry
│   ├── finn-platform-vision.md         long-term vision (v1.1, reference)
│   ├── superpowers/specs/              design specs (e.g., the v2.0 narrowing)
│   ├── adrs/                           architecture decision records
│   ├── threat-models/                  STRIDE per component
│   ├── runbooks/                       operational runbooks (added as services come online)
│   └── compliance/                     compliance source citations & mapping
├── services/                           per-service workspaces
├── packages/                           shared libraries
├── prompts/                            versioned LLM prompts
├── infra/                              Terraform for GCP
├── tests/
│   └── adversarial/                    prompt-injection corpus, cross-tenant suite
├── .github/workflows/                  CI pipelines
└── lefthook.yml                        pre-commit hooks
```

## Contact

For security disclosures: do not file public issues. Email `security@finanshels.com` (or DM the founder).

For non-security questions: open a GitHub Discussion (once the repo has a remote).
