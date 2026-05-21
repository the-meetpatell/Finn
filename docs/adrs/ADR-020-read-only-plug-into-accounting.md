# ADR-020 — Read-Only at Phase 1: Plug Into Zoho / Xero / QuickBooks / Lean, Do Not Own the Ledger

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

At Phase 1, Finn **reads** from the SME's existing accounting software (Zoho Books, Xero, QuickBooks) and bank feed (Lean, read-only), via OAuth. Finn **does not own the ledger.** There is no `ledger` service in the Phase 1 service inventory. Finn does not post journal entries, does not maintain a chart of accounts, does not own the books.

Finn writes only to its own tables (per-tenant finance graph snapshot in `finance-graph`, conversations / digests in `cfo-orchestrator`, audit chain in `audit`). It writes **nothing** to external systems at Phase 1.

The first outbound writes (mark-invoice-paid in Zoho/Xero/QB) appear at **Rung 2 (AR Collection)** per [`docs/finn-roadmap.md`](../finn-roadmap.md). The `ledger`-as-a-write-service capability from v1.1 does **not** return on any rung — Finn is a layer on top of accounting software, not a replacement for it.

## Why

- **The customer already has a ledger.** Every Finanshels SME runs Zoho / Xero / QuickBooks. Asking them to migrate is the wrong sell.
- **The book of record stays where compliance + the accountant expect it.** Auditors look at Zoho/Xero/QB. Re-doing books in Finn creates two truths and a reconciliation problem we don't need.
- **Faster time-to-value.** OAuth + sync vs onboarding a chart of accounts is 10 minutes vs 10 hours per tenant.
- **Removes the entire Books-Agent surface area** ([`docs/finn-platform-vision.md`](../finn-platform-vision.md) §6 "Books Agent" tool set). That tool surface assumed Finn was the ledger writer. With external accounting as source of truth, those tools are not needed.
- **Read-only Phase 1 also kills the highest-risk class of prompt-injection threat.** No tool call from the LLM can mutate anything external. Tool catalog is exhaustively read-only ([`finn-phase-1-product.md`](../finn-phase-1-product.md) §3).

## Alternatives considered

- **Own the ledger from day 1 (per v1.1).** Stronger long-term moat, much slower time-to-value, and the wrong sequencing for the beachhead. Rejected.
- **Read-only + write-back to accounting from day 1.** Tempting, but the moment we write to external systems we inherit their failure modes (rate limits, partial-success states, retries, idempotency-key compatibility). Phase 1 already has enough hard problems. Defer to Rung 2.
- **Build a thin in-memory ledger inside `finance-graph` that mirrors external state.** That's what `finance-graph` already is — a normalised projection, not a write source of truth. Calling it "the ledger" would be misleading.

## Consequences

- `services/ledger` is **deleted** from the Phase 1 codebase. Its content was a v1.1 placeholder.
- `services/books-agent` is **deleted** from the Phase 1 codebase.
- `packages/types` has `Ledger`, `JournalEntry-as-write`, `Payment`, `Filing`, `Approval` types moved to a `@finn/types/vision` subpath — preserved for future rungs, but not exported by default at Phase 1.
- The double-entry / posting / period-locking primitives in v1.1's `ledger` service stay in [`docs/finn-platform-vision.md`](../finn-platform-vision.md) as reference; the connector adapters in Rung 2 use them as a model for *parsing* external journal entries, never for *writing* them.
- `connectors` service is the new home for external integrations (one service per integration class, per [ADR-013](./ADR-013-one-service-per-integration-class.md)).
