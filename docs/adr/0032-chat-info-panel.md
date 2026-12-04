# 32. A chat's info block shows its channel's address, the client's phone before their username, and a timer that runs from acceptance

Date: 2026-12-01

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
- **From.** The spec says "the username, else the phone". Since the backend's
  username fix, a Facebook client's username is their page-scoped id (PSID) and
  a WhatsApp client's is their number without the plus (wa_id); neither is for
  an agent to read. WhatsApp, Viber and portal clients carry a phone.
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
thread preview the call-center pushes with the task has neither: on test it has
no `channel`, and its members are bare (`iss`, `name`, `sub`, `type`), without
a contact's username or phone.

## Decision

**Channel shows the address, else the name.**

**From shows the client's phone, else their username**, except on Facebook and
WhatsApp, whose usernames are not shown. Which of those a client is comes from
the client's own contact type, not from the thread's channel, so it holds when
the thread names no channel. A client with neither has no From line.

**The logo and the title follow the channel's type**, one `Record` per concern
in `features/chats/scripts/chatChannel.ts`, keyed by every type the backend
sends, so a new type fails the typecheck until it has an entry. Viber BM is
drawn with the Infobip logo. The title is the messenger's brand, a constant
rather than a locale key since a brand reads the same in every language,
followed by ui-sdk's "Chat"; a widget, a portal, a custom gateway and an
unknown type are titled "Chat" alone. An unknown type is drawn with the chat
icon. Both the enum and the backend's short form (`whatsapp`) are taken.

**The timer runs from acceptance (`task.bridgedAt`) and does not stop at the
chat's end**, as in `cc-workspaces`. "Started at" is the same moment, with its
date: the chat starts for the agent when they accept it. The task's
`createdAt` is not used, as the task feed resets it on every reload; only
`bridgedAt` survives one. An offer has neither a start nor a timer.

**Queue is the task's queue, hidden when it is named `transfer`**, as
`cc-workspaces` hid the queue a transfer names.

**The channel and the client come from the chat session's thread only**
(ADR-0007), which every chat with a task has, its offer window included. Until
the session has read it, Channel and From are absent; the task's preview is not
read, as it has neither.

**Only a chat with a task has the panel for now.** Closed and internal chats
will get theirs later; their window shows no toggle meanwhile.

## Considered options

- **The channel's name on the Channel line**, as the spec words it. The design
  and the backend's purpose for `address` say otherwise, and on a tenant with
  several WhatsApp numbers the number is what tells them apart.
- **Username before phone**, as the spec words it. It would show a Facebook
  client as a row of digits and a WhatsApp client's number without its plus.
- **Locale keys per channel type** for the title. Brands are not translated,
  and every new type would need a key in every locale.
- **Stopping the timer when the chat ends.** It would read as the chat's
  length, but agents know the running timer from `cc-workspaces`.

## Consequences

- From differs from the spec's order; agreed with the team, to be confirmed
  with the BA.
- A Facebook gateway created before the backend's fix shows its page id as the
  address until it is saved again.
- The chat-channel `Record`s duplicate the icon map on the unmerged chat-preview
  branch (WS-63), which is to move onto this module.
- The styleguide has no chat token for the icon box behind the logo; it is
  filled like an inbound call's, as the design draws it, with the inbound call's
  token. The header's top bar uses the chat indicator colour.
