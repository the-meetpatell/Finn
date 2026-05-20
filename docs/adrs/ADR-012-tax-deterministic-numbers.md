# ADR-012 — Tax Filings: Deterministic Numbers, LLM Narrative Only

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

Every tax filing's **numerical content** is derived deterministically from the ledger through a per-jurisdiction `TaxRulesEngine` (TypeScript code, no LLM). The LLM produces:

- Narrative summary for human review.
- Edge-case surfacing for human review.
- Optional plain-language explanations.

The LLM never determines a value that goes into a return.

## Why

Hallucination cost is unbounded for tax. Auditable, replayable, deterministic computation is the only acceptable approach.

## Consequences

- `services/tax` contains `TaxRulesEngine` modules per jurisdiction (e.g., `tax-uae-vat.ts`, `tax-india-gst.ts`).
- Filings include a hash of the input ledger snapshot; replaying with the same snapshot produces an identical return.
