# ADR-021 — Deterministic Numbers + LLM Narrative is the Trust Contract

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |
| Extends | [ADR-012](./ADR-012-tax-deterministic-numbers.md) (originally scoped to tax) — promotes the principle to *all* LLM-produced answers |

## Decision

Every numeric value Finn shows the user — runway, AR aging buckets, expense breakdowns, forecast figures, account balances, anomaly thresholds — is computed by the **deterministic** `insights` engine (and, for raw lookups, the `finance-graph` service). The LLM is restricted to **narrating** those numbers and **citing** their source rows.

The LLM never invents a number. The LLM never modifies a number. The LLM never selects between two computed alternatives by "judgment." If a question requires a number, the orchestrator routes to a typed tool that returns a struct from `insights` / `finance-graph`, the LLM consumes that struct, and the LLM produces prose around it.

This is the trust contract that makes the **≥ 98% accuracy** acceptance bar in [`docs/finn-phase-1-product.md`](../finn-phase-1-product.md) §1.4 achievable.

## Why

- **Hallucinated numbers in a finance product are unbounded liability.** A 5% probability of wrong runway in a founder digest is unshippable.
- **Deterministic compute is testable.** The 200-question eval-harness from [`docs/finn-phase-1-product.md`](../finn-phase-1-product.md) §1.4 grades both the *number* (must equal the deterministic ground truth) and the *narrative quality* separately. Separating them is the only way to make the eval meaningful.
- **LLMs are great at prose.** Narration, explanation, "why did this happen," "what should you watch" — all language-shaped tasks. Use the LLM for what it is best at.
- **All 10 Phase 1 LLM tools return structs, not numbers-in-prose.** A tool call like `finance.getRunway()` returns `{ months: 7.2, cash_today: 1_245_000, burn_30d: 173_000, sensitivity_pct: 0.12, sources: [...] }`. The LLM sees the struct and writes the paragraph; the LLM never recomputes any field.
- **Citation is structural, not narrative.** Every answer renders with anchored citations to the underlying journal rows / bank transactions / invoice line items. The UI surfaces them as click-throughs.

## Alternatives considered

- **Let the LLM do arithmetic.** Rejected — LLMs are unreliable at non-trivial finance arithmetic, especially over date ranges, currency conversions, and aging buckets. Even a 0.5% error rate is unshippable.
- **LLM emits a draft number, deterministic engine validates / corrects.** Rejected — adds latency and complexity for zero benefit. If the deterministic engine has the answer, just use it.
- **Mixed: deterministic for "official" numbers (runway, tax), LLM for "rough" estimates ("looks like spend is up").** Rejected — there is no Phase 1 question that needs a rough number; everything resolves to a structured query. If a user asks something we don't have a tool for, the LLM says so and offers what we do have.

## Consequences

- The `cfo-orchestrator` prompt explicitly forbids numeric synthesis. The system prompt template carries the invariant.
- Every tool in the 10-tool catalog ([`docs/finn-phase-1-product.md`](../finn-phase-1-product.md) §3) returns a typed struct with numbers as `number` fields and a `sources: Citation[]` array; the LLM is shown the struct shape, not raw rows.
- The eval-harness has two grading axes: (a) numbers match deterministic ground truth (must be exact / within float tolerance), (b) narrative quality (subjective, scored by a separate eval model with rubric).
- Forecast horizon, anomaly thresholds, AR-aging buckets are tenant-configurable but **deterministically defined per tenant** — never chosen by the LLM at runtime.
- When the deterministic engine returns "insufficient data" / "ambiguous," the LLM must surface that explicitly — never paper over with a guess.
- This decision is enforced at the prompt level *and* at the eval-harness level. The prompt is best-effort; the eval is the gate.
