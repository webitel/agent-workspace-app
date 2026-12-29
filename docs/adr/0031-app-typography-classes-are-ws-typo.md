# 31. The app's typography classes are `ws-typo-*`; the styleguide's `typo-*` only change their font

Date: 2026-11-27

## Коротко

- Типографіка застосунку — класи `ws-typo-*` (Work Sans за Figma). Застосунок має використовувати лише їх. Два компоненти ще мають голі `typo-*` (TD-18).
- Класи `typo-*` стайлгайду отримують лише шрифт Work Sans, розміри лишаються їхні. Так компоненти `wt-*` не змінюють розміру.
- Для кирилиці запасний шрифт — Montserrat: у Work Sans кирилиці немає. Tooltip, popover і chip поки лишаються на Montserrat.
- Рішення тимчасове: коли стайлгайд випустить нові токени, файл `typography.css` приберемо, а `ws-typo-*` перейменуємо на назви стайлгайду. Відкрите: KI-61…KI-63, TD-18.

## Status

Accepted, temporary. Supersedes [ADR-0024](0024-work-sans-typography-override.md).
[WS-82](https://webitel.atlassian.net/browse/WS-82).

## Context

ADR-0024 redefines the styleguide's `typo-*` classes by name with the Work Sans
values from the "New-WorkSpace" Figma file. Those classes are not only the app's:
`@webitel/ui-sdk` components put them in their own templates (`wt-label` is
`typo-subtitle-2`, the field of `wt-input-text` is `typo-body-1`). The Figma tokens
of the same name have other sizes, so redefining the classes resizes every library
component with them: `wt-label` goes from 12px/500 to 16px/400, while the design
keeps it at 12px/500.

## Decision

`src/app/css/typography.css` holds three things, all in the `wt-typography` layer
after the styleguide:

- **`ws-typo-*`** — the Figma typography (H1–H6, Subtitle-1/2, Body-1/2 + bold,
  Caption + bold, Overline) under the app's own prefix, used by the app's
  components. Values and the name mapping are as ADR-0024 set them.
- **The styleguide's `typo-*`, font only** — one rule sets `font-family` to
  Work Sans (Montserrat as the Cyrillic fallback) and nothing else, on the
  fifteen classes the styleguide defines: `typo-heading-1` to `-4`,
  `typo-subtitle-1`/`-2`, `typo-body-1`/`-2` and their `-bold`,
  `typo-button--md`/`--sm`, `typo-caption`, `typo-caption-bold` and
  `typo-overline`. Their sizes, weights and line heights stay the styleguide's.
- **`body`, font only** — the same font on `body`, which ui-sdk sets to
  Montserrat in its `wt-default` layer. Text without a `typo-*` class and
  without a font of its own inherits it: the app's own unstyled text.

A `wt-*` component gets its size from one of two places. A component that puts a
`typo-*` class on an element and sets no size of its own takes the styleguide's
size from that class, in Work Sans: `wt-label` is `typo-subtitle-2`, so
12px/500, and the field of `wt-input-text` is `typo-body-1`, 14px/400. A
component that sets a size in its own styles keeps it, because those styles (a
component's scoped styles, or ui-sdk's own `primevue.css`) sit outside any
cascade layer and win over `typo-*` and `ws-typo-*` alike; the PrimeVue theme
itself is in the `primevue` layer. The `primevue.css` rules for the tooltip,
popover content and chip set Montserrat as well, so they stay Montserrat (see
Consequences).

The app uses `ws-typo-*` only, never a bare `typo-*`. Two components still use a
bare `typo-*` (TD-18).

## Considered options

- **Keep the names, scope the sizes to the app's elements** (for example
  `.typo-body-1:not([class*="wt-"])`). Rejected: library components also put
  `typo-*` on inner elements without a `wt-` class, which would still be resized,
  and the rule would be invisible at the call site.
- **Alias Work Sans as `Montserrat` in `@font-face`.** Changes the font only, so it
  does not solve the size clash, and it hides which font is really rendered.

## Consequences

- Text in `wt-*` components has the styleguide's sizes (for example the
  field of `wt-input-text` is 14px/400), and each such screen needs checking
  against its design.
- The tooltip, popover content and chip stay Montserrat until the app runs on a
  ui-sdk that no longer sets the font on them directly
  ([WS-210](https://webitel.atlassian.net/browse/WS-210), waiting on design).
  A TODO on the `body` rule in `typography.css` marks the ui-sdk bump and the
  check that follows it. Those rules are outside any layer,
  so `wt-typography` cannot override them, and the app does not add an unlayered
  override of its own.
- PrimeVue tokens and the `WtTypography` enum are not overridden, as in
  ADR-0024.
- When the styleguide ships the new tokens, this file goes and `ws-typo-*` are
  renamed to whatever the styleguide names them.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-61
(the override is local until the styleguide ships Work Sans and the new
tokens), KI-62 (the tooltip, popover content and chip stay Montserrat) and KI-63
(Work Sans has no Cyrillic, so Ukrainian text mixes it with Montserrat). Ours
to fix, in [TECH_DEBT.md](../../TECH_DEBT.md): TD-18 (the app still uses bare
`typo-*` classes).
