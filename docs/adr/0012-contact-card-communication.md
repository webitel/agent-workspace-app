# 12. The contact card's Communication section shows what the contact returns, a messenger without a name as a bare icon

Date: 2026-11-10

## Коротко

- Розділ Communication картки контакту показує телефони, пошти й месенджери з самого контакту, без окремого запиту. Мапер `toContactCommunication` дає по списку на кожну вкладку.
- Месенджер показує `user.name` як є. Запис без імені показуємо лише іконкою шлюзу. Інші поля запису замість імені не підставляємо.
- На вкладці Phones кнопка дзвінка набирає номер через `useOutboundCall`.
- Телефон або пошту додають у формі на вкладці лише в трьох місцях: сторінка Contacts, панель дзвінка, поки він `active` або `hold` (не під час дзвону і не після завершення), панель прийнятого й не завершеного чату. Інші панелі картку лише показують.
- Форма перевіряє дані схемами CRM через regle. Після збереження власник контакту перечитує його.
- Відкрите: KI-37…KI-40, KI-67.

## Status

Accepted. Implemented in [WS-125](https://webitel.atlassian.net/browse/WS-125),
[WS-170](https://webitel.atlassian.net/browse/WS-170),
[WS-171](https://webitel.atlassian.net/browse/WS-171) (US_07.07),
[WS-195](https://webitel.atlassian.net/browse/WS-195),
[WS-196](https://webitel.atlassian.net/browse/WS-196) and
[WS-267](https://webitel.atlassian.net/browse/WS-267).

## Context

The contact card (Е7) shows a contact's phones, emails and messengers under
"Communication options", on Phones, Messaging and Emails tabs (AC_07.07.02–04).
All three come with the contact itself: `ContactsAPI.get` already asks for
`phones`, `emails` and `imclients`, so the section adds no request.

Phones and emails carry their value (`number`, `email`). A messenger
(`imclients`, `ContactsIMClient`) does not have one field to show. A link to a
messenger is one of two kinds, never both — see **IM client** in `CONTEXT.md`:

- a legacy chat client, with `user` (`{ id, name }`, from the external service);
- an IM-stack contact, with `imContactId` (a UUID from the im-contact-service),
  a `user` that has a name but no id, and a `username` of its own. The backend
  puts the username into `user.name` when the contact has no name, and leaves both
  out when the username is only a technical id.

On the test stand a legacy client's `user.name` holds the name and the username
as one string (`"Name Surname username"`), with no username field of its own. The
other fields on a record are not for the agent's eyes: `externalId` is the
client's id inside the messenger, `app.name` is the name of our own bot, and
`imContactId` is a UUID. The gateway comes as `protocol`, named either as in
`ChatGatewayProvider` (`telegram`, `viber`, `infobip_whatsapp`, …) or as a chat
channel type in its short form (`telegram_bot`, seen on an IM-stack contact).

## Decision

**A pure mapper, `toContactCommunication`, turns the contact into three lists of
`{ id, value, icon? }`,** one per tab, in the order the API returns them. The
section renders whichever list is active, without knowing which tab it is. Phones
and emails get a fixed icon; a messenger gets its gateway's icon from ui-sdk's
`ProviderIconType[protocol]`, or, for a `protocol` that is a chat channel type,
from the same `ChatChannelIcon` the chats use. An unknown `protocol` gives no icon
rather than an error.

**A messenger shows `user.name` as it comes.** The username is not cut out of a
legacy client's string: there is no rule for where the name ends. An IM-stack
contact's separate `username` is not shown.

**Every messenger record is listed, and one without a name shows as its gateway
icon alone.** The agent still sees that the contact can be reached there. Nothing
else on the record is shown in place of the name — what the backend does not
return is left out, not approximated, as in ADR-0001 and ADR-0010. Phones and
emails without a value are dropped.

**Actions go into the row's `actions` slot, filled by the section per tab,** so
the row and the mapper stay unaware of them. On Phones the slot holds the shared
`phone-call-button` (AC_07.07.05), the same green handset as in the phone
columns of the tables, at the right end of the row. A click dials through
`useOutboundCall`, so the agent gets the outbound call card; while a call is
starting, the button of the number being dialled is disabled and a click on
another is dropped. It is shown in every panel that
renders the card, during a call too. Send message (AC_07.07.06) is not
rendered. Every row is as tall as one holding an action button, so tabs whose
rows have none (Messaging, Emails) are spaced like Phones.

**A phone or an email is added in three places only.** On the Contacts page,
always, on both its tabs: the contact picked on Contacts, the user's contact
picked on Users. On the call panel, while the call is accepted (`Active` or
`Hold`), the same condition as CREATE, SELECT and Contact search there: not
while it rings, nor while an outbound call is not yet answered, nor after
hangup. There any contact the panel shows takes one, linked to the call or not:
one of several identified contacts, a search result. On the chat panel one is
added while the chat is accepted and has not ended, the same condition as SELECT
and Contact search there (ADR-0042). Every other panel that renders the card
(History, Missed, Offline member, Self-assigned call, Active chats) shows it
read-only. The card is told by `canAddCommunication`, off unless one of those
three panels turns it on.

**It is added inline, on its own tab** (AC_07.07.08–09). An add button sits at
the right of the tab row on Phones and Emails. On Messaging (AC_07.07.10 is not
built), and wherever adding is off, it is hidden but keeps its place, as it is
taller than the tabs and the row would otherwise jump on every switch or when
the call is accepted. It opens a form
between the tabs and the list: the value (Phone number / Email) and a
**Communication type** of that tab's channel, loaded with
`CommunicationsAPI.getLookup`, with no type picked in advance. A second click
leaves the open form as it is. Cancel and save sit below, cancel first, as in
the design. Switching the tab or the contact drops the form and what was typed. A form
already open stays open and can still save once the call is no longer accepted
(a hangup mid-typing); only a new one cannot be opened.

The rules are CRM's, and so is the way they are checked: the form runs
`contactPhoneSchema` / `contactEmailSchema` from api-services through regle's
`useRegleSchema` (`autoDirty`), as CRM's forms do, so the app depends on
`@regle/schemas` directly. A value and a type are required, an email must look
like one, a phone number has no format. Save stays disabled until they pass.
The value field shows its error under it only while something is typed in, so
a malformed email is marked; an empty value, never typed or cleared, is not
filled yet rather than wrong and shows nothing, as in cc-workspaces (CRM's
popup marks it as required). The type select shows no error either, since a
picked type cannot be cleared. The error texts come from
ui-sdk's `configureZod`, set up in `main.ts` as in CRM; for a malformed email
it gives the raw `invalid_format`, exactly as CRM does, until ui-sdk handles
that issue. The record goes through `PhonesAPI.add` /
`EmailsAPI.add` with `primary` set when it is the first on its tab, as CRM and
cc-workspaces do. The form only checks and hands over what was typed; the
section saves it, since a tab switch drops the form mid-save and the emit of an
unmounted form is lost. While it is saving, save is disabled; a failure is
notified by api-services and leaves an open form with what was typed. On
success an open form closes, and the card reports the contact changed even if
the agent has switched tabs meanwhile. Whoever holds the contact reloads it in
place: `contact-card-by-id` with `useContact().reload`, a call's and a table
row's found contacts by putting the reloaded one in place of the found one
(ADR-0020). No loader, the order stays the API's. If the panel has moved to
another contact, nothing is reloaded, as that contact loads anew.

Where adding is allowed, the button is shown to every agent: the spec sets no
rights for it and cc-workspaces checks none. A save the backend refuses fails like any other.

## Considered options

- **A fallback for a messenger without a name** (`externalId`, `app.name`). Both
  are on the record, neither identifies the client to an agent, and `app.name`
  would name our bot as if it were them.
- **Icons chosen in the component per tab.** It would keep the mapper smaller,
  but a phone reached through a messenger gateway (not MVP) would then need a
  branch in the template; with the icon on the row it is a mapper change.
- **Adding to the Linked contact only,** as cc-workspaces does. QA's rule is
  the call being accepted, nothing more; and here the only identified contact
  is linked while the call still rings, so being linked would not keep adding
  out of an Offer anyway.
- **Hiding add only while the call rings,** keeping it after hangup. CREATE,
  SELECT and the search already stop at hangup; adding follows them.
- **A disabled add button** instead of a hidden one. CREATE is not rendered at
  all while the call is not accepted, and the hidden button already exists for
  Messaging.
- **CRM's rights check on add** (the contact's `mode` has `w` and the user can
  create Contacts). Not in the spec; left for the BA to ask for.
- **`WtInlineAddPanel` from ui-sdk.** It puts save before cancel and spaces them
  closer than the design, so the form lays out its own two buttons.
- **Pushing the saved record into the shown contact,** as cc-workspaces does.
  It would mutate the loaded contact and guess where the backend puts the
  record; a refetch shows what is stored.
- **Validating by hand with the same schemas** (`safeParse` for save, a
  vuelidate-shaped object for the email error). It keeps the app off a new
  direct dependency, but duplicates what regle does and spells the email error
  differently from CRM.

## Consequences

- A legacy client shows its name and username together, an IM-stack contact its
  name alone, until the backend returns the two apart for legacy clients.
- Empty tabs show an empty list; empty states are deferred, as for the card's
  Info fields.
- An agent without the right to edit the contact can fill the add form and only
  learns it from the error on save. Adding the check is a condition on the add
  button.
- A malformed email reads `invalid_format` until ui-sdk's `configureZod`
  translates that issue; the fix belongs there, and corrects CRM too.

## Known gaps

The add form and the create form (ADR-0032) behave differently when the call or
the chat ends: a create form left open is closed, while an add form left open
stays and can still save. Open for the team: one rule for both, or this
difference kept on purpose (KI-67). Open around this decision, in
[KNOWN_ISSUES.md](../../KNOWN_ISSUES.md): KI-37 (a legacy
messenger's name and username come as one string), KI-38 (an empty tab has no
empty state), KI-39 (adding checks no rights) and KI-40 (a malformed email reads
`invalid_format`).
