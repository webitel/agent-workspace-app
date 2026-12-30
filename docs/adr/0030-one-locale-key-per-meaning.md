# 30. One locale key per meaning, ui-sdk's first, kept so by a test

Date: 2026-11-25

## Коротко

- Один зміст — один ключ локалі. Текст, що вже є в ui-sdk з тим самим змістом англійською та українською, беремо з ui-sdk.
- Спільний для модулів текст іде під `ui.reusable.*`. Доменний термін лишається у своєму домені.
- Однаковий англійський текст ще не привід зливати ключі: важить зміст.
- Тест `locale-duplicates.test.ts` ловить дублікати. Свідомі винятки — в allow-list з причиною.
- Відкрите: TD-29, KI-64.

## Status

Accepted. [WS-163](https://webitel.atlassian.net/browse/WS-163) (NWS localization).

## Context

The app's messages (`src/app/locale/`) are written per screen, and a module
tends to add
its own key even when another module has the same text with the same
meaning: "Message", "Unknown contact" or "Post-processing" under several keys,
"Queue" as an app key next to ui-sdk's `objects.queue.queue`.
The values of the other seven locales are generated rather than written
by a translator, so two keys that read the same in English drift apart in the
others ("Maʼlumot" next to "Ma'lumot" in `uz`). ui-sdk's messages are
merged into the same i18n instance and translated into all nine locales.

## Decision

- A text already in `@webitel/ui-sdk`'s locale with the same meaning (checked in
  English and Ukrainian) is read from there: `objects.queue.queue`,
  `objects.contact`, `objects.chat.chat`, `objects.team`, `reusable.status`,
  `reusable.name`, `webitelUI.iconAction.hints.variables`.
- Inside the app, one meaning has one key. A text shared by several modules goes
  under `ui.reusable.*` (`unknownContact`, `info`, `interactions`, `message`,
  `waitTime`); a domain term stays with its domain
  (`ui.processing.postProcessing.title` for every Post-processing tab and the
  call history popup, `ui.chatList.tabs.active` for both Active chats tabs).
- Equal English text is not enough to merge. Keys stay apart when the meaning
  differs (an action vs a channel state, an agent's name vs a queue's).
- Where two keys differ in wording, the product chose one (2026-11-25):
  "Wait time", "Post-processing", «Інформація» for every Info tab,
  "Interactions" for both windows, and ui-sdk's «Знімки екрана»
  (`objects.screenshots`).
- "Wait time" is the one wording across the app: the offer card's countdown and
  the Self-assigned table's column both read `ui.reusable.waitTime`
  ([ADR-0001](0001-incoming-interaction-offers.md), KI-70).
- `src/app/locale/__tests__/locale-duplicates.test.ts` fails on two app keys
  with the same English text, and on an app key whose English and Ukrainian
  match a ui-sdk key. Each deliberate exception sits in an allow-list with its
  reason; the test also fails on an allow-listed key that no longer exists.

## Consequences

- The iFrame tab keeps its two keys ("iFrame" in the call window, "Iframe" in
  the chat window) and is allow-listed: the tab is not built yet and may be
  renamed, so its texts are settled then.
- A ui-sdk text changes under the app when ui-sdk changes it. That is the point
  of reusing it, and the reason the test checks the meaning in two languages
  before calling it a duplicate.
- The transfer popup's queues table reads its Name column from `reusable.name`
  («Назва»), not the agents' `ui.call.transfer.columns.name` («Ім'я»).

## Known gaps

- The test fails on an allow-listed key that no longer exists, but not on one
  that stays and stops being a duplicate, so an exception can outlive its
  reason (TD-29).
- The Call window's Interactions, Screenshots, Contact and iFrame tabs are
  commented out ([WS-183](https://webitel.atlassian.net/browse/WS-183)), and so
  are the chat window's Interactions, Contact and Iframe tabs
  ([WS-234](https://webitel.atlassian.net/browse/WS-234)), so
  `ui.reusable.interactions`, `objects.screenshots` and both iFrame keys are
  read by no live code. The iFrame keys are
  tracked as KI-64 in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md).
