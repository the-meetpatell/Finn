# ADR-013 — One Service Per Integration Class

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

A single service owns each integration class:

- `services/banking` — the ONLY service that talks to bank rails (Lean, Tarabut, Plaid, Setu, TrueLayer).
- `services/tax` — the ONLY service that talks to tax authorities (FTA, GSTN/GSP, HMRC, IRAS).
- `services/document` — the ONLY service that talks to OCR providers (Document AI, Mistral OCR).

Adding a provider in a region = a new adapter inside the service, behind a single `Provider` interface — not a new top-level service.

## Why

- **Provider abstraction at exactly one boundary.** Other services don't know who the bank is.
- **Secret scope** is small and well-defined: only `banking` ever reads banking credentials.
- **Compliance scope** is small and well-defined: only `tax` is in the path of regulated submissions.

## Consequences

- `BankingProvider`, `TaxAuthorityProvider`, `OcrProvider` interfaces in `packages/types`.
- Per-region adapters in `services/banking/src/providers/{region}/`.
