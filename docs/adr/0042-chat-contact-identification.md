# 42. A chat's contact is the one bound to its thread, otherwise the candidates the backend identified; the agent binds one

Date: 2026-12-11

## Коротко

- Контакт чату — той, що прив'язаний до треду (Bound contact). Інакше показуємо кандидатів (Contact candidate), яких знайшов бекенд, по одному.
- Єдиного верифікованого кандидата прив'язує сам бекенд. Застосунок сам нічого не прив'язує, тому SELECT є й для єдиного неверифікованого кандидата.
- Агент прив'язує контакт через SELECT (кандидат чи результат пошуку) або створює його через CREATE. Бекенду передаємо, як контакт обрано: selected, searched чи created.
- Блок контакту працює як у дзвінка: пошук, CREATE, додавання телефону чи пошти.
- Змінити контакт можна лише в прийнятому чаті, який ще не став завершеним (Ended chat). Прив'язку іншим агентом видно лише після повторного відкриття чату.
- Запити йдуть через `@webitel/api-services`: chat-web-sdk не передає, як обрано контакт.

## Status

Accepted. Implemented in
[WS-69](https://webitel.atlassian.net/browse/WS-69) (US_07.03–07.05 for
chats). Reuses the contact block of calls (ADR-0020, ADR-0013), contact
creation (ADR-0032) and the contact search (ADR-0035).

## Context

The chat window's right panel shows the chat's contact under the chat's info
block (ADR-0036), as the call window's does for a call.

A call is identified by the frontend: the contact linked to the call, else a
search of contacts by the client's number, and the only match is linked at
once (ADR-0020). `cc-workspaces` identified a chat the legacy way, by the
client's IM user, and linked nothing by itself.

For chats the backend identifies the client itself.
`GET /im/v1/threads/{thread_id}/contact_candidates` gives:

- the CRM contact bound to the thread (`crm_contact_id`), if any;
- how it was bound (`crm_contact_source`): by identification, selected,
  searched or created by an operator;
- the candidates it found, verified first. A verified candidate matched a value
  that came from the channel platform; an unverified one matched a value the
  client typed.

The backend binds the only verified candidate itself, and does not bind one
again after an operator cleared the contact.
`PUT /im/v1/threads/{thread_id}/crm_contact` binds a contact with how the
operator chose it, and with write access to the contact also links the
thread's IM contact to it, so the client is found by it next time.

Both endpoints are in `@webitel/api-services` (the IM gateway's generated
client); `@webitel/chat-web-sdk` binds a contact but without its source, and
has no candidates.

## Decision

**The panel shows what the backend identified, and binds nothing unasked.**
A bound contact is shown alone, loaded by its id. Otherwise the candidates are
shown in the backend's order, one at a time when there are several. With none,
the Unknown contact.

**The agent binds a contact with SELECT, telling the backend how they chose
it**: a candidate as selected, a contact from their own search as searched, a
contact created in the panel as created. SELECT is offered for a lone
candidate too, as nobody bound it (an unverified one), unlike a call's lone
identified contact, which is already linked. A second SELECT while one is
binding is ignored; a contact created meanwhile is bound at once, and only the
newest binding sent shows its answer, so it replaces the selected one.

**The contact block works like a call's.** The search, contact creation, a
phone or an email added on the card, a bound contact that fails to load, and
the `wbt_hide_contact` system setting behave as they do for a call. The create
form starts with the chat client's name and phone.

**Only an accepted chat that has not ended can change its contact.** An offer
opened from its card shows its contact without SELECT, search, CREATE or
adding to the card, as `cc-workspaces` did; so does a chat in
post-processing. A closed or internal chat has no right panel (ADR-0036).

**The contact is identified when the chat is opened and after the agent's own
binding.** A contact another agent binds, and the `contact_candidates_changed`
flag of the thread's updates, are not followed: the app does not read the
IM updates for a thread yet.

**The thread is called through api-services**, `getDefaultInstance()` with the
generated thread management client, so the source of a binding reaches the
backend.

## Considered options

- **Identifying a chat in the frontend, as a call is** (searching contacts by
  the client's IM contact or phone and linking the only match). Not taken: the
  backend identifies and binds by itself, and a second identification would
  disagree with it.
- **Binding through chat-web-sdk**, where the rest of the chat lives. Not
  taken: it sends no source, and has no candidates.

## Consequences

- `contact-identification` has a `canSelectLoneContact` prop, which the chat
  panel sets while the chat has no bound contact, and `contact-create-form` an
  `initialDraft`.
- `useChatContact` and `useCallContact` share the agent's search
  (`useContactSearch`), the contact fields and the contact reloader, which live
  with the panel's contact components in `ui/sidebar/components/contact`.
- A contact bound by another agent shows only when the chat is opened again.
