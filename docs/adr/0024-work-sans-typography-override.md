# 24. The new Work Sans typography overrides the styleguide's `typo-*` classes locally, by name, with Montserrat as the Cyrillic fallback

Date: 2026-11-18

## Коротко

- Цей ADR замінено на ADR-0031. Тут лише історія: нова типографіка Work Sans перевизначала класи `typo-*` стайлгайду локально, за назвою.
- Для кирилиці запасним шрифтом був Montserrat: у Work Sans кирилиці немає.
- Відкрите (веде ADR-0031): KI-61, KI-63.

## Status

Superseded by [ADR-0031](0031-app-typography-classes-are-ws-typo.md): the app's
classes are `ws-typo-*`, and the styleguide's `typo-*` change their font only.
Source: the Typography section of the "New-WorkSpace"
Figma file (node 7854:49976).

## Context

The `typo-*` classes and the Montserrat font come from `@webitel/styleguide`
(26.12), which has no Work Sans and none of the new tokens. The design uses
Work Sans with new values: H1–H6, Subtitle-1/2, Body-1/2 (+ bold), Caption
(+ bold, italic), Overline.

## Decision

`src/app/css/typography.css`, imported after the styleguide (it imports
`fonts.css` itself, so `main.ts` has one import), redefines the
`typo-*` classes in the styleguide's own `wt-typography` layer (so PrimeVue and
component styles still win). Work Sans is served the way the styleguide serves
Montserrat: `src/app/css/fonts.css` holds one `@font-face` per weight, over woff2
files in `src/app/assets/fonts/work-sans/` (latin and latin-ext subsets), and each
class sets its own `font-family`. No font package is a dependency. All of it is
meant to be deleted once the styleguide carries the same tokens.

The styleguide also repeats these values as PrimeVue tokens
(`lib/primevue/semantic/sizes/typography`) and in the `WtTypography` enum. Those
are not overridden here, so `@webitel/ui-sdk` components that take typography
from PrimeVue keep the old values until the styleguide is updated.

- **Mapped by name, not by size.** `typo-body-1` is the Figma Body-1, which is
  12px light where the styleguide's class is 14px; 14px is the Figma Body-2,
  `typo-body-2`.
  Text at call sites changes size accordingly and each screen needs checking
  against its design. Mapping by size was the rejected alternative.
- `typo-heading-5` and `typo-heading-6` are new. `typo-button--*` is not in the
  design and stays as the styleguide has it.
- Letter spacing `-1` in Figma is -1% (`-0.14px` at 14px), written `-0.01em`.
- **Work Sans has no Cyrillic.** Ukrainian text falls back per glyph to
  Montserrat, which the styleguide already loads, so UK strings render in a mix
  of the two until the design settles a Cyrillic font.
- Overline is written as 12/16 regular, not uppercase, as in the Figma sample;
  the styleguide's is uppercase.

## Consequences

Two sources of typography exist until the styleguide is updated; a change there
will be hidden by this file.

## Known gaps

This ADR is superseded, so these items are tracked under the Known gaps of
[ADR-0031](0031-app-typography-classes-are-ws-typo.md). In
[KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-61 (the override is local until the
styleguide ships Work Sans and the new tokens) and KI-63 (Work Sans has no
Cyrillic).
