# 26. An outbound attempt is linked to its call by the dial's ids, or by the tab's socket until they come

Date: 2026-11-19

## Коротко

- Спроба вихідного дзвінка (Outbound attempt) з'являється раніше за свій дзвінок, а сокет шле події всім вкладкам агента. Тому вкладка має впізнати свій дзвінок, а не вгадувати.
- З веб-телефоном набір одразу повертає `sipId`, і спроба бере лише дзвінок із цим id.
- Без веб-телефона `callId` приходить лише після того, як відповів пристрій агента. До того спроба бере дзвінок, який платформа позначила сокетом цієї вкладки (`call.isFromThisInstance()`).
- Методу виключення («перший новий вихідний дзвінок») більше немає. Набір, що не повернув ids, не вдався, і його спроба закривається.
- Плажка дзвінка, набраного в цій вкладці, сама розгортається після відповіді. З веб-телефоном це відповідь клієнта. Без веб-телефона це мить, коли слухавку взяв агент, а в клієнта ще може дзвонити (погоджено з БА 2026-12-31).
- Відкрите: KI-73, KI-74, KI-75.

## Status

Accepted. Implemented in [WS-155](https://webitel.atlassian.net/browse/WS-155)
on `webitel-sdk` 26.4.48, the release that tells which socket placed a call.

## Context

An **Outbound attempt** exists before its `Call` does: the call reaches the SDK
list only on `Ringing`. Socket events go to the user, not to the tab, so the
list also holds calls dialled in another tab or on a desk phone. The attempt's
card can hang up and mute its call, so it must hold the right one.

`linkAttemptsToCalls` used to match by elimination: the first new outbound call
nobody owns. An attempt stuck in Dialing then adopted a call dialled later
elsewhere. Review of WS-155 held that such guessing covers a gap in another part
of the system and has to be fixed there. Two SDK changes did:

- `Client.call` resolves with `OutboundCallResult { callId?, sipId? }` (26.4.45).
- A call carries the id of the socket that placed it, `sock_id` on the `ringing`
  event, and `call.isFromThisInstance()` compares it with the tab's own (26.4.48).

What each dial gives, and when:

- **With a web phone** the dial resolves with `sipId` (the SIP Call-ID followed
  by the from-tag) before the call rings; `call.sipId` is a prefix of it. Checked
  live: `sipId` at 169 ms, `ringing` at 482 ms. The JsSIP web phone does not send
  its socket id with the INVITE, and the call arrives without one (checked live on
  2026-12-25), so `isFromThisInstance()` is `false` here.
- **Without a web phone** (the agent talks on a desk IP phone) `call_invite`
  returns `callId`, equal to `Call.id`, only once the agent's own device
  answers: the backend runs a FreeSWITCH originate, which replies on the SIP
  200 OK. Checked live: `ringing` at 70 ms, `active` at 699 ms, `callId` at
  720 ms. `call_invite` goes through the tab's socket, so the call should carry its
  id (KI-75).
- **A failed web phone dial** resolves without ids: the SDK emits `error` and
  resolves that same dial with `undefined`. An external phone also resolves with
  `undefined`, without an `error`; this app sets none.

## Decision

`callsStore.call` returns `DialedCallIds | null` (`null` when the dial was not
made, failed or was rejected; the attempt is then dropped). The attempt keeps the
ids; its `dialedCallIds` is `null` while the request is open.
`linkAttemptsToCalls` looks only at outbound calls that were not listed when the
attempt dialled and whose parent is not listed (a **Consult call** has one, and can
come from the same tab):

1. **The dial returned ids:** the attempt takes only the call they name
   (`isCallMatchingDialedCallIds`). If it holds another one, it gives that one up.
2. **The request is still open:** the attempt takes the call placed from this
   tab's socket.

A socket id names a tab, not a dial. That is enough for step 2, because
`callsStore` keeps one dial request open at a time; a late call of a rejected dial
is the exception (see Consequences).

Linking reruns on a change to the call list only: the SDK sets a call's `id`,
`sipId` and `socketId` when it creates the call and never later.

An attempt announces the answer of its call, and that expands the call dock. With a
web phone it is the callee's answer. Without one the call goes `active` when the
agent's own device answers, so the dock expands while the callee may still ring
(KI-73). Agreed with the BA on 2026-12-31 (WS-155): agents without a web phone do
dial from the workspace, and their dock expands once they pick up.

## Considered options

- **Elimination.** Dropped: it is a guess, and a wrong one hangs up another call.
- **A correlation id per dial, returned on the call's events.** The backend built
  it and replaced it with the socket id in review. With one open request per tab
  the socket id is as exact, except for a late call of a rejected dial.
- **The socket id alone, without the dial's ids.** The web phone does not send
  it, and that is the main way agents call.
- **Linking only after the request resolves.** Without a web phone the card would
  never show Ringing.
- **A link deadline** (an attempt older than N seconds stops taking calls). The
  value is a product decision, and a slow but healthy attempt loses its call.
- **Leaving the dock collapsed without a web phone**, because `active` is not the
  callee's answer there. Dropped by the BA's decision above.
- **Expanding the dock on the callee's answer without a web phone too.** It needs a
  new backend event, and the BA chose the agent's own answer.
- **Remembering which calls earlier attempts had**, so that an open request cannot
  take one. It matters only for a web phone whose calls carry the socket id, and
  the one in use does not send it.

## Consequences

- Without a web phone the card needs a backend that sends `sock_id`
  (`freeswitch-mod-grpc` #28). On an older one it stays in Dialing until the
  agent's device answers, and Hangup before that closes the card while the device
  keeps ringing. So the backend is released first. The socket path is not yet
  checked on a live instance (KI-75).
- On a backend without `sock_id` the dock still expands without a web phone, but only
  when the dial returns `callId`, just after the agent's device answers.
- A failed web phone dial closes its card, and the agent sees the SDK's error. The
  SDK does not emit `INVALID_STATE_ERROR`, so that failure closes it silently.
- The SDK's other web phone (RPC, used when the backend reports `b2bua`) is not
  checked. Should its calls carry the socket id, an open request could take a call
  dialled just before it from the same tab.
- Without a web phone, if the tab's socket closes between the dial and `ringing`,
  the attempt stays in Dialing: the socket ids differ, and the reply with `callId`
  never comes (KI-74). Its request then counts as open until a reload.
- An attempt with an open request can take a Consult call from the same tab whose
  original call has already left the list, and expand the dock for it once it is
  answered. Accepted as rare.
- A rejected request drops the attempt even when its call has already rung. A call
  that rings after the rejection can be taken by the next dial's open request, and
  the dock then expands for that call instead of the one just dialled.
  Whether the backend rejects a dial the agent's device did not answer is not
  checked.
- An attempt whose call never comes after a successful dial stays in Dialing until
  the agent closes it. It takes no other call.
- When an external phone is wired in, its `call` must return the ids of the call
  it placed, or its attempts are dropped.
- The card is shown only in the tab that dialled. Whether other tabs should show
  a ringing outbound call too is a product question raised in WS-155.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-73
(without a web phone, the agent's own answer counts as the callee's), KI-74 (a dial
open when the socket closes blocks dialling) and KI-75 (the socket id on a call
placed without a web phone is not checked live).
