# 38. The chat list's items read chat-web-sdk's thread previews

Date: 2026-12-09

## Коротко

- Ім'я клієнта, чергу, останнє повідомлення й кількість непрочитаних у item списку чатів дає один запит тредів за `ids`, сторінками по 100, а на вкладці Active ще й сторінка списку (ADR-0046). Далі їх оновлюють thread previews з chat-web-sdk.
- Доки тред не прочитано, на Active його item немає, а на Snoozed він без черги і з loader замість імені клієнта. Із задачі їх не беремо: її тред застаріває.
- Previews слухають сокет: нове повідомлення збільшує лічильник, якщо його написав не агент. Прочитання зменшує лічильник, зокрема з інших пристроїв.
- Прочитання в сесії чату одразу скидає лічильник.
- Коли агент вийшов із чату, а той ще в списку (постобробка), item зберігає клієнта, чергу й останнє повідомлення, без лічильника непрочитаних.
- Фільтр і лічильники непрочитаних сховані, доки не прочитано лічильник хоча б одного чату зі списку. Бейдж чатів у навігації рахує лише активні чати з непрочитаними.
- Відкрите: KI-68, KI-81.

## Status

Accepted ([WS-218](https://webitel.atlassian.net/browse/WS-218)).
This record says how an item's client, queue, last message and unread count are
read and kept current. Which chats are listed is
[ADR-0046](./0046-chat-list-pages-threads-by-cursor.md)'s, which shows them in these
previews' order. On the Snoozed tab the task's `displayName` lets the search find a
chat whose client has not been read yet. Nothing an item shows comes from the task:
its own thread is a snapshot from when the chat was distributed, and two sources for
one item could disagree.

## Context

A chat list item shows its chat's client, queue, last message and the agent's
unread count, kept current while the list is open. The previews are kept
for the listed chats, apart from the chat sessions that hold history
(ADR-0007).

Options considered:

1. **Read history per listed chat** and keep the newest from the chats socket,
   reading all again after a reconnect. One request per chat, and no unread
   count: the backend gives it only on the thread.
2. **One read of the listed threads by `ids`**, kept current by chat-web-sdk's thread previews (`createThreadPreviews`).
   Seeded with threads as `fetchThreads` returns them, they hold each thread's
   client (`members`), queue, last content message (`lastContentMsg`) and the
   agent's unread count (`unreadCount`).
   They follow the chats socket: a new message raises the count unless the
   agent wrote it, edits and deletions change the newest message, and a read
   moves the count down, from this window or the agent's other devices
   (`MessageStatus`). After a reconnect, or when the browser tab is shown
   again, they read their threads again.

## Decision

Option 2.

**The previews store wraps one thread previews instance**, built once the chats
socket exists and built again only if who the agent is changes. It is told who
the agent is, which tells their own messages apart: their chat account's
contact, or before it answers the webitel contact whose subject is their user
id, which is the same contact.

**An item the previews do not hold shows its client, queue and last message as
last read.** This covers new previews that are still reading the chats, and a
chat the agent has left: the previews drop its thread, while it stays listed
through post-processing, and the agent has to see whose chat they are finishing.
The store keeps what was last read, not chat-web-sdk: for the SDK the thread is gone, and
only the app knows its chat is still listed. The unread count is not kept: a
read no longer reaches the previews, so it would never go down. The chat keeps its
place in the order too, or its item would leave the Active tab. It stays there until
the list is read again: the server leaves such a chat out (KI-81).

**The chats of the task feed are read by id**, those the server has not returned yet,
though the socket may have named them (its events bring no client), in
`fetchThreads({ ids })` pages of 100 (the most the API answers), asking for the
fields the previews need (`THREAD_PREVIEW_FIELDS`), whenever the list changes.
That read gives each item its client, queue, last message and unread count; so
does the previews' own read of a chat they first hear of from the socket. A page
that fails is read once more after 5 seconds. A chat the answer leaves out, or whose page
failed again, is read on the next change of the list or the next reconnect. A
chat that leaves the list and returns is not read again: the previews kept
following it. The whole task feed is read, not only the pages shown, because the
unread count covers every active chat: the store reads the chats store's listed
threads itself, and only the list asks it for a thread (its items, the Snoozed
tab's search and the Active tab's unread filter), though the previews hear of every
thread the agent is in.

**A page of the Active tab seeds the previews too** (`seedThreads`): it is read with
the same fields, so its items need no second read to show (ADR-0046). A thread held
already is skipped, as the page may be older than what the socket has brought since.

**An item's last message is the thread's last content message** ([DES-729]): a
system notice (a member joined, the chat was transferred) never replaces it.

**A read drops the count at once.** A chat session's timeline is given the
previews, and tells them when it read the thread.

**The chats nav badge counts what the Active tab's green indicator counts**: the
active chats with unread messages. A snoozed chat waits on the Snoozed tab and
does not call the agent back.

## Consequences

- The list costs one request per 100 newly listed chats. On reconnect it reads
  only the listed chats the server has not returned yet; the previews read their
  own threads again.
- Until its thread is read, a chat has no item on the Active tab, which shows only
  threads the server has returned. On the Snoozed tab its item has no queue and a
  loader stands in for its client, though the task names the queue; when the read and
  its retry fail, or the answer leaves the chat out, that item shows **Unknown
  contact** and no queue until a later read brings them.
- The unread count, the unread filter and the Active tab's green indicator work
  on what the backend counts. They stay hidden until a listed chat's count has
  been read (`hasUnreadData`): before then "nothing is unread" would be a gap,
  not a fact, and the filter would empty the list for no reason. A read that
  answers for none of the listed chats leaves them hidden.
- Another device reading a chat is heard of from the socket, when it sends
  `MessageStatus` for the agent.
- The coordinator does not pass socket messages to the previews nor read them
  again on reconnect. `useChatsSocket` hands `ThreadMessage` to the chat list only,
  to list a chat whose page is not loaded yet (ADR-0046).

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md):

- KI-68: whether an answer that returns none of the listed chats should count
  as an answer and show the unread filter is open for the team.
  `chat-list.spec.ts` ("shows no unread filter while there is no unread data"
  and the matching test for the count) pins the current behaviour.
- KI-81: a chat in post-processing goes from the Active tab when the list is read
  again.

[DES-729]: https://webitel.atlassian.net/browse/DES-729
