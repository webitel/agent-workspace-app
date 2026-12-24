# 34. A chat is transferred from its top bar; an agent takes it by a thread transfer, a bot by joining, and the app then ends the agent's task

Date: 2026-12-08

## Коротко

- Чат переводять із верхньої панелі чату, у попапі з вкладками Agents і Bots. Вкладка Agents — та сама, що в попапі переведення дзвінка.
- Агентові чат передаємо переведенням треду (`transfer`). Бота додаємо до треду (`addMember`).
- Після будь-якої з цих дій застосунок сам завершує задачу агента, як End chat (ADR-0005). Бекенд її не завершує.
- Статус — Proposed, доки не закриті питання WS-48. Відкрите: KI-27…KI-31.

## Status

Proposed. Implemented in [WS-48](https://webitel.atlassian.net/browse/WS-48);
the backend contract is from [WS-47](https://webitel.atlassian.net/browse/WS-47).
Becomes Accepted once the open questions under Known gaps are answered.

## Context

The chat top bar holds a Transfer button for the transfer flow
(Е6). WS-48 has it open a popup with two tabs, Agents and Bots, one search
field above them, and a Transfer button for the picked row.

The call transfer popup (WS-95) has an Agents tab built on a
`createTableStore` (ADR-0016), and a tab enum `TransferTab`.

The chat backend offers two requests on a thread (WS-47):

- `ThreadManagement_Transfer` (`threadsService.transfer`) hands the thread to
  a contact. An agent is a webitel user, so the contact is the user's own:
  issuer `webitel`, subject the user id.
- `AddMember` (`threadsService.addMember`) adds a contact to the thread. WS-47
  names it for bots.

Neither request ends the agent's call-center task: after a transfer the chat
is no longer the agent's, but its task stays in the feed.

## Decision

**The popup is `chat-transfer-popup.vue`, opened from the chat top bar.** The
button is enabled while the task has a thread, is not in post-processing and is
not an offer still to be accepted (`canTransfer` in `chat-top-bar.vue`);
a chat that goes into post-processing, or a switch to another chat, closes an
open popup.

**The Agents tab is the call popup's.** `transfer-agents-table.vue`, its store
and its row type live in `ui/transfer`, and
both popups mount the same component. The tab enum `TransferTab` lives there
too and includes `Bots`; the call popup gives `Bots` no transfer mode
(`TRANSFER_MODES_BY_TAB`) and never shows it. Every transfer table names its
search filter `TransferFilterName.Search`.

**The Bots tab is a `createTableStore` like the others.**
`transferBotsApiModule` reads `contactsService.fetchContacts` with
`onlyBots: true` and the search as `q`; a contact without an issuer or a
subject is left out, because a bot joins the thread by them.

**An agent takes the chat by a transfer, a bot by joining it.**
`useChatTransfersStore` sends `transfer` with the user's contact for an
agent, and `addMember` with the bot's issuer and subject for a bot, both as
`ROLE_MEMBER`. An agent row without a user has no contact to take the chat,
so Transfer stays disabled for it.

**The app ends the agent's task after either one** with `endChat(task)`, as
the End chat button does (ADR-0005). The transfer has already gone through by
then and cannot be repeated, so a failed end is only notified and the popup
still closes. A failed transfer keeps the popup open with the picked row.

## Considered options

- **A separate `ChatTransferTab` enum** for the chat popup. Rejected:
  the two popups list the same kinds of destination, and
  one enum keeps the Agents tab one value in both.
- **Leaving the task to the backend.** Rejected: nothing ends it, so the chat
  would stay in the agent's feed after it was handed over.
- **A transfer for bots too.** Rejected: WS-47 names `AddMember` for bots.

## Consequences

- `TRANSFER_MODES_BY_TAB` holds an empty entry for `Bots`, which only the chat
  popup shows.
- The agents list is the call popup's: it is not filtered by the chat channel
  and shows no channel states.

## Known gaps

Open questions, each a known issue with a marker in the code (WS-48 A2–A5,
and KI-31): the `AddMember` body for a bot
([KI-27](../../KNOWN_ISSUES.md#ki-27-the-addmember-body-for-a-bot-is-not-confirmed-ws-48-a2)),
the role and `sub` of an agent transfer
([KI-28](../../KNOWN_ISSUES.md#ki-28-the-role-and-sub-of-an-agent-transfer-are-not-confirmed-ws-48-a3)),
where a bot's description lives
([KI-29](../../KNOWN_ISSUES.md#ki-29-where-a-bots-description-lives-is-not-confirmed-ws-48-a4)),
and the chat's agents list
([KI-30](../../KNOWN_ISSUES.md#ki-30-the-chats-agents-list-is-the-calls-ws-48-a5)),
and that the app ends the agent's task itself after a transfer
([KI-31](../../KNOWN_ISSUES.md#ki-31-the-app-ends-the-agents-task-after-a-transfer)).
