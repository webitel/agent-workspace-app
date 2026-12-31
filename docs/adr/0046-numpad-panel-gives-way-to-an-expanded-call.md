# 46. The numpad panel stands above the tray and gives way to an expanded call

Date: 2026-12-15

## Коротко

- Панель нумпаду (нумпад і картки вихідних дзвінків) стоїть над треєм дзвінків, на відступі з токена `Dialer/Sizes/Root/offset-bottom`, а не з літерала.
- Styleguide 26.12.11 досі віддає цей токен як 0px, тому `src/app/css/main.css` задає 48px на `body`. Це тимчасово, з позначкою TODO.
- Коли агент сам кліком розгортає плашку активного дзвінка, нумпад закривається, а картки згортаються. Дзвінки при цьому дзвонять далі.
- Поки картки згорнуто, на кнопці нумпаду в rail є бейдж-крапка без цифри, і клік повертає картки замість нумпаду. Крапка зелена, поки хоч один згорнутий дзвінок триває, і червона, коли всі в No answer (DES-888).
- Згорнута картка в No answer лишається схованою. Alt+N поки не згортає розгорнуту плашку, це віддано задачі про хоткеї.

## Status

Accepted. Asked for in
[WS-201](https://webitel.atlassian.net/browse/WS-201). The badge's design is
[DES-888](https://webitel.atlassian.net/browse/DES-888).

## Context

The numpad and the outbound call cards share one floating panel in the
bottom-left corner (the Dialer in the design). Both it and the conversation
tray sat on the viewport's bottom edge, so a ringing card covered the pill of
the active call underneath (WS-201).

## Decision

- The panel stands above the conversation tray, at the Dialer spec's
  `Dialer/Sizes/Root/offset-bottom` (`--wt-ws-dialer-sizes-root-offset-bottom`).
  The token is used rather than a literal 48px. Styleguide 26.12.11 still ships
  it as `0px`, so `src/app/css/main.css` sets it to 48px on `body`, marked TODO,
  until the library ships the spec's value.
- When the agent clicks an active call's pill to expand it, the numpad closes
  and the outbound call cards collapse. Collapsing only hides the cards: their
  calls keep ringing. Only the agent's click on the pill does this: a pill
  expanded any other way (WS-155 expands it by itself when an outbound call is
  answered) closes nothing.
- While cards are collapsed, the numpad's rail button carries a badge, and its
  click brings the cards back instead of opening the numpad. Alt+N does the
  same. Without collapsed cards the button toggles the numpad, as before.
- The badge is a dot without a number (DES-888): green (`online`) while a
  collapsed call still rings, red (`busy`) once it ends in No answer. The design
  shows one card only. With several collapsed, the dot is red only when all of
  them are in No answer; this rule is ours, still to confirm with the BA.
- The numpad store keeps the ids of the cards it collapsed, not a flag. An
  attempt started afterwards (from a contact or a table) shows its card at once.

## Consequences

A collapsed card stays hidden when its attempt ends in No answer, by decision:
the badge turns red to show it is still there. With cards collapsed and the numpad
open (Back to dialpad on a newer card), the first click on the rail button only
brings the cards back. Alt+N does not collapse an expanded pill yet (a click on
the rail does, as an outside click); that is left to the hotkeys work.

The badge does not say how many cards are collapsed. A ringing Consult call's card
(ADR-0017) floats on its own and is neither raised nor collapsed by this.
