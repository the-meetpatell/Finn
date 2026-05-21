## Summary

<!-- 1-3 bullets — what changed and why. Focus on "why", not "what" — the diff already shows what. -->

## Plan section reference

<!-- Reference docs/finn-phase-1-product.md sections this PR implements, e.g. "§3 LLM Tool Catalog". For long-term-vision context only, reference docs/finn-platform-vision.md. For the rung the change belongs to, reference docs/finn-roadmap.md (e.g. "Rung 1 scope"). -->

## AI involvement

<!-- REQUIRED if the PR is labelled `ai-assisted`. Otherwise delete this section.
What was AI-generated:
What was reviewed line-by-line:
What was spot-checked:
What I am uncertain about:
Why each new dependency (if any) was added:
-->

## Security checklist

- [ ] No hardcoded secrets / credentials / service-account JSON.
- [ ] User input validated at boundaries (Zod).
- [ ] SQL parameterised only (no raw concat).
- [ ] Authorization via the inline TS authz module (Phase 1) — not application-coded. OPA returns at Rung 3.
- [ ] If new agent capability: STRIDE threat model is in `docs/threat-models/`.
- [ ] If touching `/services/audit/**`, `/services/identity/**`, `/services/connectors/**`, `/services/cfo-orchestrator/**` (Phase 1 high-risk paths): two human reviewers requested.

## Test plan

<!-- - [ ] Tests added / updated for the change
- [ ] Tested locally with `pnpm test`
- [ ] Manual verification of <flow> in preview env if applicable -->
