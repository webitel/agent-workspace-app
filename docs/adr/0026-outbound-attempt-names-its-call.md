# 26. An outbound attempt is linked to its call by the ids the dial returns, elimination only without them

Date: 2026-11-19

## Status

Accepted. Implemented in [WS-155](https://webitel.atlassian.net/browse/WS-155)
on `webitel-sdk` 26.4.45, the release that returns the ids.

Matching by elimination is interim. It covers gaps outside the frontend: the
backend names the call only after the agent answers, and the SDK hides a failed
web phone dial. Once both are fixed (see *Interim elimination*), elimination is
removed and a new ADR supersedes this one.

## Context

An **Outbound attempt** exists before its `Call` does: the call reaches the SDK
list only on `Ringing`. `client.call()` in `webitel-sdk` 26.4.44 resolves with
nothing, so `linkAttemptsToCalls` matched by elimination: the first new
outbound call nobody owns. An attempt stuck in Dialing (the SDK swallows a
failed `phone.call()`) then adopts a call dialled later on a desk phone or in
another tab, and since WS-155 the call dock expands for that call. Raised in
review of WS-155.

Socket events go to the user, not to the tab, so the call list cannot tell
which tab dialled. Only the dial itself can say which call it placed.

A change to `webitel-sdk` makes `Client.call` resolve with
`OutboundCallResult { callId?, sipId? }`. It was checked live through
`npm link`:

- With a web phone, the dial resolves with `sipId` (the web phone's session
  id: the SIP Call-ID followed by the from-tag) about 250 ms before the call
  rings. `call.sipId` is a prefix of it. With two tabs dialling, each matched
  only its own call.
- Without a web phone (the agent talks on a desk IP phone), `call_invite`
  returns `callId`, equal to `Call.id`, but only once the agent's own leg
  answers, so `Ringing` arrives first. Checked live in WS-155: `ringing`
  came 70 ms after the dial, `active` at 699 ms, the `callId` at 720 ms. The
  backend runs `call_invite` as a FreeSWITCH originate, which replies only on
  the SIP 200 OK.
- An external phone (a custom `cli.phone` whose `call()` returns nothing)
  resolves without ids. This app never sets one: `cli.phone` is only the SDK's
  own JsSIP or RPC web phone. The one external phone in the making, the
  Softphone Companion ([WTEL-10073](https://webitel.atlassian.net/browse/WTEL-10073)),
  is not released in either workspace.

## Decision

`callsStore.call` returns `DialedCallIds | null` (`null` when nothing was
placed), copied from the SDK's `OutboundCallResult` by `toDialedCallIds`. The
attempt keeps the ids. `linkAttemptsToCalls` first gives an attempt with ids
only the call they name (`isCallNamedByDialedIds`: `callId` equal to `call.id`, or `sipId`
starting with `call.sipId`) and that was not listed when it dialled. It never
adopts another call by elimination. A call it took by elimination before the
ids came is given up as soon as the ids name another call, so until its own
call rings its card controls nothing. A call held only by elimination does not
count as owned against the ids: the attempt they name takes it, and the
attempt that held it goes back to Dialing. The same holds once that attempt is
gone (answered, closed): a call handed out earlier is claimed together with how
it was linked, and only a claim by the ids keeps it from another attempt's ids.
Otherwise an attempt whose `sipId` arrives after an attempt without ids took and
answered its call would stay in Dialing beside that call for good. Attempts
without ids (the request still open, an external phone, a failed web phone dial)
are matched by elimination as before, after the attempts with ids, so they
cannot take a call another attempt named, nor any claimed call. Linking reruns
on a change to the call list only: `webitel-sdk` 26.4.45 sets a call's `id` and
`sipId` when it creates the call and never later.

## Considered options

- **A link deadline** (an attempt older than N seconds stops adopting calls).
  Tried in WS-155 and dropped: the value is a product decision, and a slow but
  healthy attempt still loses its call.
- **A correlation id sent with the dial and returned on the call's events.**
  The web phone path sends only `X-Webitel-Display` / `X-Webitel-Contact-Id`
  and drops `params.variables`, so it needs backend and SDK work. The backend
  rejected it as too costly, and the ids the dial already has are enough.
- **Linking only after the request resolves.** Without a web phone the id comes
  after the answer, so the card would never show Ringing.
- **Dropping elimination now.** Rejected for the time being. With a desk IP
  phone, which agents do use, the card would stay in Dialing until the agent
  answers, where `main` shows Ringing. A failed web phone dial would leave a
  card in Dialing until the agent closes it.

## Interim elimination

Review of WS-155 held that frontend logic which guesses is a gap in another
part of the system, to be fixed where it is. Elimination stays only until:

- **Backend:** `call_invite` returns the call id at once, before the originate
  is answered (agreed by the backend; it would run the originate separately).
  How a failed originate then reaches the frontend is still open.
- **SDK:** `Client.call` reports a failed web phone dial instead of resolving
  `undefined` (an `error` in `OutboundCallResult`, or a rejection), so the
  attempt can be cleared with a notification.
- **External phone:** when the Softphone Companion or any other external phone
  is wired in, its `call` must return the ids of the call it placed.

Then `linkAttemptsByElimination`, `callIdsClaimedByElimination` and the rule
that ids take a call back from elimination are removed, and an attempt without
ids is an error, not a guess.

## Consequences

- Without a web phone, the attempt is still linked by elimination while it
  rings, until the `callId` arrives. Hanging up in that window ends whichever
  call elimination picked, which can be one dialled elsewhere at the same
  moment.
- A failed `phone.call()` resolves without ids, so such an attempt can still
  adopt a foreign call. Telling a failure apart needs the SDK change above.
- An attempt that has ids but whose call never comes (the web phone session
  fails after the dial) stays in Dialing, with no deadline (see the rejected
  link deadline above). It no longer adopts a foreign call.
