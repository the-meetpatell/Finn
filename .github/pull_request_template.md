## Summary

<!-- 1-3 bullets — what changed and why. Focus on "why", not "what" — the diff already shows what. -->

## Plan section reference

<!-- Reference finn-architecture-plan-v1.md sections this PR implements, e.g. "§4 RLS pattern" -->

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
- [ ] Authorization via the policy engine; not application-coded.
- [ ] If new agent capability: STRIDE threat model is in `docs/threat-models/`.
- [ ] If touching `/policy/**`, `/banking/**`, `/tax/**`, `/audit/**`, `/services/identity/**`: two human reviewers requested.

## Test plan

<!-- - [ ] Tests added / updated for the change
- [ ] Tested locally with `pnpm test`
- [ ] Manual verification of <flow> in preview env if applicable -->
