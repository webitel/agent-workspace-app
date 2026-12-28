# 18. Bridging is offered from the live call, between any two Active calls

Date: 2026-11-16

## Коротко

- Іконку з'єднання (Bridge) показуємо лише тоді, коли активних дзвінків більше одного, і лише на дзвінку не на утриманні. З'єднання з утриманого оригіналу завершувало дзвінок.
- Попап перелічує інші активні дзвінки. Connect з'єднує одразу, без підтвердження.
- Після з'єднання застосунок нічого не закриває: вікна йдуть за списком дзвінків SDK.
- З'єднання з живого дзвінка ще не перевірено наскрізь на живому інстансі, зокрема чи `bridgeTo` потребує утримання. Відкрите: KI-54, TD-12.

## Status

Accepted. Implemented by [WS-95](https://webitel.atlassian.net/browse/WS-95).
Bridges the Consult call of [ADR-0017](0017-consult-call-is-derived.md), among
others.
Not confirmed end to end on a live instance (see Consequences).

## Context

AC_14.02.07 gives the agent a way to join two **Active calls** so the agent
drops out and the two parties talk. BA (2026-11-13) said it is not a consult-only
feature: any two Active calls qualify, and with a single call the icon means
nothing. The SDK offers `call.bridgeTo(otherCall)` and says nothing about which
of the two calls has to be held. Bridging a Consult call from the held original
ended the call instead of handing the client to the other agent (2026-11-13,
live).

## Decision

**The bridge icon shows only while the agent has more than one Active call, and
only on a call that is not on hold** (`hasMultipleActiveCalls`, `canBridgeFrom`
in the dock lane). The agent bridges from the live call, which in a consult is
the answered Consult call, never from the held original.

**The popup lists every other Active call and Connect bridges at once.** There
is no pick-then-confirm step: one row, one Connect, as in the Figma `Bridge
calls` dialog. This also settles the spec's open question of which two calls
Connect joins when there are more than two: the call the popup was opened from
and the row's call.

**The app closes nothing after a bridge.** The two connected calls stay active,
a queue call goes on to its **Post-processing** like any ended call, and the
windows follow the SDK call list. `bridgeCalls` only sends the request and
reports a refusal (`bridgeFailed`). The popup itself closes once the request is
accepted, or when the call it was opened from ends.

## Considered options

- *Offer bridging on every Active call.* Rejected: from the held original it
  ended the call, so the icon would lead the agent into losing the client.
- *Hold the live call ourselves before bridging.* Rejected: whether `bridgeTo`
  needs a held call is unknown, and holding it speculatively would hide the very
  behaviour that has to be learned from a live call.

## Consequences

- **Unverified:** whether `bridgeTo` needs one of the calls held, and what a
  bridge from the live call does end to end. To check on a live call with BA
  against the old workspace. If the live call has to be held first, that is a
  change to `bridgeCalls`, not to the popup.
- A held call has no icon, so an agent who wants to bridge from it
  has to resume it first.
- The Call window's top bar has no bridge icon; bridging starts from the
  call dock.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-54
(a bridge is not checked on a live call). Ours to fix, in
[TECH_DEBT.md](../../TECH_DEBT.md): TD-12 (a bridge starts from the dock only).
