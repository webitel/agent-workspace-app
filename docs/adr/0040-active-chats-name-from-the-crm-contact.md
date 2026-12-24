# 40. The Active chats table names a row after its CRM contact, loaded per page; sorting and the search go by the messenger name

Date: 2026-12-17

## Коротко

- Колонка Name таблиці Active chats показує ім'я CRM-контакту треду. Пошук тредів повертає лише id контакту.
- Без CRM-контакту — ім'я в месенджері, далі читабельний username, далі телефон. В AC_02.06.02 імені з месенджера немає: контакт, далі username, далі телефон (KI-69).
- Імена завантажуємо одним запитом `ContactsAPI.getList` на сторінку. Сторінку показуємо, коли прийшли обидві відповіді, тож ім'я не змінюється на очах.
- Контакт, що не повернувся (немає доступу або видалений), вважаємо відсутнім: рядок відкривається як Unknown contact.
- Сортування й пошук ідуть за іменем у месенджері, а не за CRM-іменем. Відкрите: KI-65, KI-69.

## Status

Accepted. Built in [WS-44](https://webitel.atlassian.net/browse/WS-44)
(US_02.06), on the threads search of
[WS-43](https://webitel.atlassian.net/browse/WS-43).

## Context

The Name column of the Chats page's Active tab is the identified contact's
name; without one, the client's username in the messenger, and without that,
their phone (AC_02.06.02; see Known gaps). The identified contact of a chat is
the CRM contact
an operator picked for its thread.

The threads search (`ThreadManagement.Search`) returns that contact's id
(`crm_contact_id`) and no name. Asked for `crm_contact { id, name }`, as it
returns `queue { id, name }`, the IM backend declined: CRM contacts live in
another service, a copy of the name would go stale when the contact is renamed,
and it would show a contact's name to an agent CRM's access rights hide it from.

The same search sorts by Name (`sort=±name`) and searches the counterparts
(`q_scope=THREAD_SEARCH_QUERY_SCOPE_COUNTERPARTS`) by the name the agent sees
in the messenger: name, username, phone. It knows no CRM names.

## Decision

**The table loads the CRM names itself, one request per page.** After the
threads search answers, `activeChatsApiModule` asks `ContactsAPI.getList` for
the page's distinct `crm_contact_id`s at once (`id` filter, `fields: id, name`)
and hands the page to the table only when both have answered, so a row never
changes its name once shown. A page with no CRM contact makes no second
request.

**A row's Name is the CRM contact's `name.commonName`,** else the client's
messenger name, else their username if a person can read it, else their phone.

**A contact that does not come back counts as none.** CRM leaves out a contact
the agent may not see, and a deleted one. Such a row shows the messenger name
and opens as an **Unknown contact**, the same as a thread with no CRM contact,
rather than a contact card that cannot load. A failed contacts request is
notified by api-services and leaves every row of the page that way; the threads
are still listed.

## Considered options

- **The name in the thread** (`crm_contact { id, name }`). Declined by the IM
  backend for the reasons above.
- **One request per row** (`ContactsAPI.get`). Twenty requests for a page of
  twenty, where the search takes a list of ids.
- **Showing rows first and filling the names in when they arrive.** Faster to
  first paint, but a name changes under the agent's eyes.

## Consequences

- Sorting by Name and the search do not match the column for a row with a CRM
  contact: they go by the client's messenger name, the column shows the CRM
  one. Fixing it needs CRM names in the threads search.
- Each page of the table waits for two requests in a row.
- A CRM contact renamed while the table is open keeps its old name until the
  page is loaded again.

## Known gaps

Open around this decision, in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md):

- The Name falls back to the client's messenger name before their username,
  where AC_02.06.02 says the contact, then the username, then the phone. The
  code and this ADR keep the messenger name; it awaits the BA's answer
  (KI-69).
- KI-65: the search sorts and matches by the messenger name, so the order and
  the matches do not follow the column for a row with a CRM contact.
