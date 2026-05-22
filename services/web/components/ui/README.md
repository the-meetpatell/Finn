# Finn UI primitives

Mobile-first responsive primitives used by every page in `services/web`. Import via the barrel:

```tsx
import { Container, Stack, Grid, Card, Button, Input, Badge } from '../../components/ui';
```

## Design tokens

Defined in [`app/globals.css`](../../app/globals.css) under `@theme`:

| Token | Purpose |
| --- | --- |
| `--color-background` / `--color-foreground` | Page surface and text |
| `--color-card` / `--color-border` | Card surface and outline |
| `--color-accent` / `--color-accent-strong` | Brand accent + hover state |
| `--color-success` / `--color-warning` / `--color-danger` | Status hues |
| `--text-fluid-{xs..3xl}` | Type scale using `clamp()` — no breakpoints required |
| `--container-app` | Max width for the app container (80rem) |

Type scales smoothly from mobile to desktop via `clamp()`. Safe-area env() insets keep content clear of notches and home bars on iOS/Android.

## Breakpoints

Tailwind v4 defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px.

Mobile-first: write base utilities for the smallest screen, then layer `sm:` / `md:` / `lg:` overrides.

## Touch targets

`@media (pointer: coarse)` enforces 44px minimum on buttons, links with `.btn`, inputs, selects, and textareas. `Button` sizes (`sm`/`md`/`lg`) map to 40/44/48px minimum heights.

## Primitives

### `<Container>`

Centered max-width wrapper with responsive horizontal padding (`px-4 sm:px-6 lg:px-8`) and safe-area inset support inherited from `body`.

```tsx
<Container size="xl">…</Container>
```

`size`: `sm | md | lg | xl | full` (default `xl`).

### `<Stack>`

Flex layout with responsive gap presets. Use `responsive` to stack on mobile and lay out as a row from `sm` up.

```tsx
<Stack gap="lg" responsive align="center" justify="between">…</Stack>
```

### `<Grid>`

Two modes:

```tsx
{/* Breakpoint columns */}
<Grid cols={{ base: 1, sm: 2, lg: 3 }} gap="md">…</Grid>

{/* Intrinsic auto-fit */}
<Grid minItemWidth="16rem" gap="lg">…</Grid>
```

### `<Card>` / `<CardHeader>` / `<CardTitle>` / `<CardDescription>`

```tsx
<Card padding="md">
  <CardHeader>
    <div>
      <CardTitle>Cash position</CardTitle>
      <CardDescription>Across all bank accounts</CardDescription>
    </div>
  </CardHeader>
  …
</Card>
```

### `<Button>`

Variants: `primary | secondary | ghost | danger | success`. Sizes: `sm | md | lg`. `fullWidth` for mobile-first forms.

```tsx
<Button variant="primary" size="lg" fullWidth>Continue</Button>
```

### `<Input>` / `<Textarea>`

Labelled, accessible, error/hint states.

```tsx
<Input label="Email" name="email" type="email" hint="We never share this." />
<Textarea label="Reason" name="reason" />
```

### `<Badge>`

Status pill. Tones: `neutral | pending | posted | danger | info`.

## Guidance

- Reach for primitives before raw Tailwind. Use raw utilities only when the primitive lacks the right knob.
- Default mobile-first: single column at `base`, expand to multi-column from `md` or `lg`.
- Don't fight `safe-area-inset-*` — the body already pads horizontally; only add it where you opt out of `<Container>`.
