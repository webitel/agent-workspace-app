# 36. A chat's info block shows its channel's address, the client's phone, username or messenger name, and a timer that runs from acceptance

Date: 2026-12-01

## Коротко

- Інфо-блок чату в правій панелі. Рядок Channel — адреса каналу чату (номер WhatsApp, назва сторінки Facebook), інакше його назва.
- From — телефон клієнта, інакше читабельний username, інакше ім'я з профілю месенджера. Це відрізняється від специфікації: у ній username іде першим.
- Логотип і заголовок «<месенджер> Chat» визначає тип каналу, через `Record` з записом для кожного типу. Viber BM малюємо логотипом Infobip.
- Таймер іде від прийняття чату (`task.bridgedAt`) і не зупиняється після завершення, як у `cc-workspaces`.
- Channel і From беремо лише з треду сесії чату. Панель поки має лише чат із задачею. Відкрите: KI-18, KI-32…KI-35.

## Status

Accepted. Implemented in
[WS-69](https://webitel.atlassian.net/browse/WS-69) (US_06.03). Builds on
ADR-0019 (the panel follows the route) and ADR-0023 (one info component per
communication).

## Context

US_06.03 puts a block about the chat at the top of the chat window's right
panel: the chat channel's logo and "<messenger> Chat", a timer, when the chat
started, then Channel, From and Queue.

What the spec asks for and what the data and the design give differ in places:

- **Channel.** The spec says "the bot's name". The design shows the WhatsApp
  business number, and the backend added the channel's address for exactly
  this line: the WhatsApp number, the Facebook page's name, the Viber BM sender
  name. A widget or a portal has a name and no address.
- **From.** The spec says "the username, else the phone". The backend gives
  a Facebook client their page-scoped id (PSID) as username, and
  a WhatsApp client their number without the plus (wa_id); neither is for
  an agent to read. WhatsApp, Viber and portal clients carry a phone. A
  Telegram account without a @username has its numeric id as its username (the
  same as the contact's `sub`), and no phone. `cc-workspaces` showed a chat's
  client by their name only.
- **The logo table** lists Infobip, WhatsApp, Telegram, Facebook, Messenger,
  Widget and Custom. The backend sends a fixed set of channel types that has no
  Infobip and no Messenger: its Viber BM is the gateway the spec calls Infobip,
  and Facebook is Messenger.
- **The timer.** The spec counts from acceptance and says nothing of the end.
  `cc-workspaces` showed a chat's timer on its card only, from acceptance, and
  kept it running through post-processing.
- **The title.** `cc-workspaces` had no "<messenger> Chat" title, and ui-sdk
  names only the legacy gateway providers (Telegram Bot, Meta, Web chat…), none
  of WhatsApp, Facebook, Instagram or Viber BM.

The thread read over REST carries `channel`, with the type as an enum
(`THREAD_CHANNEL_TYPE_WHATSAPP`), and its members with their contacts. The
thread preview the call-center pushes with the task has neither in full: its
`channel` has the name and the type in short form (`telegram_bot`) but no
address, and its members are bare (`iss`, `name`, `sub`, `type`), without a
contact's username or phone.

## Decision

**Channel shows the address, else the name.**

**From shows the client's phone, else their username, else the name their
messenger profile shows.** A username is skipped when it is not for people to
read: on Facebook and WhatsApp always, and on any channel when it only repeats
the client's id (`sub`). Which channel a client is on comes from the client's
own contact type, not from the thread's channel, so it holds when the thread
names no channel. A client with none of the three has no From line.

**The logo and the title follow the channel's type**, one `Record` per concern
in `features/chats/enums/` (`ChatChannelIcon`, `ChatChannelBrand`), keyed by
every type the backend
sends, so a new type fails the typecheck until it has an entry. Viber BM is
drawn with the Infobip logo. The title is the messenger's brand, a constant
rather than a locale key since a brand reads the same in every language,
followed by ui-sdk's "Chat"; a widget, a portal, a custom gateway and an
unknown type are titled "Chat" alone. An unknown type is drawn with the chat
icon. Both the enum and the backend's short form (`whatsapp`) are taken.

**The timer runs from acceptance (`task.bridgedAt`) and does not stop at the
chat's end**, as in `cc-workspaces`. "Started" is the same moment, its date
and its time on lines of their own: the chat starts for the agent when they
accept it. The task's
`createdAt` is not used, as the task feed resets it on every reload; only
`bridgedAt` survives one. An offer has neither a start nor a timer.

**Queue is the task's queue, hidden when it is named `transfer`**, as
`cc-workspaces` hid the queue a transfer names.

**The channel and the client come from the chat session's thread only**
(ADR-0007), which every chat with a task has, its offer window included. Until
the session has read it, Channel and From are absent; the task's preview is not
read, as it has neither the channel's address nor the client's contact.

**Only a chat with a task has the panel for now.** Closed and internal chats
will get theirs later; their window shows no toggle meanwhile.

## Considered options

- **The channel's name on the Channel line**, as the spec words it. The design
  and the backend's purpose for `address` say otherwise, and on a tenant with
  several WhatsApp numbers the number is what tells them apart.
- **Username before phone**, as the spec words it. It would show a Facebook
  client as a row of digits and a WhatsApp client's number without its plus.
- **No From line for a client with no phone and no readable username**, as the
  spec has it. A Facebook client and a Telegram client without a @username would
  show nothing an agent can tell them by, where the messenger's name is what the
  client sees as themselves.
- **Locale keys per channel type** for the title. Brands are not translated,
  and every new type would need a key in every locale.
- **Stopping the timer when the chat ends.** It would read as the chat's
  length, but agents know the running timer from `cc-workspaces`.

## Consequences

- From differs from the spec: the phone comes first, and the messenger's name
  stands in when there is neither; agreed with the team, to be confirmed with
  the BA. The name is not unique and does not tell two accounts apart.
- A Facebook gateway whose stored address is still its page id shows that id
  on the Channel line until the gateway is saved again.
- The chat-channel `Record`s are shared: the Chats page's source column
  (`chat-source-table-cell`) draws a channel with the same `ChatChannelIcon`.
- The styleguide has no chat token for the icon box behind the logo; it is
  filled like an inbound call's, as the design draws it, with the inbound call's
  token. The header's top bar uses the chat indicator colour.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-18
(no right panel for a chat without a task), KI-32 (the From line's order is
not the spec's), KI-33 (a Facebook page id shown as the address), KI-34
(Channel and From absent until the thread is read) and KI-35 (the icon box
borrows the inbound call's colour token).
