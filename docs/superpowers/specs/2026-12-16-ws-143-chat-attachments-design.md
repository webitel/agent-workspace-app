# WS-143 — chat message types and the "Attach files" send flow (F2 of WS-132)

Status: design, 2026-12-16. Jira: WS-143 (frontend story of US_30.01; WS-142 is its backend pair).
Epic WS-132, feature F2 of the WS-132 plan (`ws-132-plan.uk.md`, sections B and C/F2).

## Intent

US_30.01 (MVP P0): an operator in agent-workspace-app sends photos, videos and files to a customer
the way messengers do — pick from a "Photo/video | File" menu, review in an "Attach files" modal,
add a caption, send — and sees every message type in the history rendered as designed (image grid,
GIF, video, audio, file cards), including their own uploads in flight.

Today the paperclip opens the OS picker and sends at once, with no caption, no preview, no menu;
three images render 2+1, image-mime documents render as file cards, and an uploading message
shows nothing but a clock icon.

## Sources

- Confluence WPR/2173534218 (E30), US_30.01, AC_30.01.01–11. No limits on count, size or type.
- Figma "New WorkSpace" `rKBYGGSWuSwpg8hHeHis0Q`, page "🟣 Ready for DEV" `5355:12046`.
  Node ids and screenshots: scratchpad `figma/f2-figma-findings.md` (copied to the side-session notes folder).
- Video/Audio player sizes: Design System library (`Video Player` 26690:48106); already coded in
  `webitel-ui-sdk/packages/styleguide/src/lib/primevue/semantic/sizes/player` + `wt-vidstack-player`.

## Goals

1. Attach menu on the paperclip: "Photo/video" (image icon) and "File" (document icon), Figma `13551:5699`.
2. Two "Attach files" modals (500 wide, "Selected files (N)", caption, SEND / CANCEL):
   - Photo/video: grid of previews (Figma `13580:16105`, 1–6 layouts), each with a remove control and,
     for videos, a duration badge (AC_30.01.02 — Figma lacks both; add them in the Send File modal's style).
   - File: list of 64px rows — thumbnail for images, extension icon otherwise, name, "582 kB • png",
     trash (Figma `13334:75172`).
   - Caption pre-filled from the composer draft; sending sends files + caption as one message.
3. History rendering (Figma `Img` set `13549:5629`, 256 wide, radius 8, 1px gaps, cover crop):
   - 1 image 256×192; 2 images 256×96 halves; 3 images 256×128 = left 170×128 + right column 85×64 / 85×63;
     4+ = the 3-layout with a `#00000080` "+N" overlay on the last cell.
   - Sending state: every image cell blurred 20px with a 24px spinner (AC_30.01.05).
   - Not-sent state: keep F1's grey placeholder + "Not sent" / Retry (already shipped in 26.12.9).
   - GIF: image cell with a "GIF" chip bottom-left (`13236:23716`).
   - Video: existing `wt-vidstack-player` at SM (256×201), caption below.
   - Audio: existing `wt-player` per Figma `12978:2589`.
   - File cards: 40px extension icon, SemiBold 12 title, "66 kB • pdf"; several files stacked with 4px gap
     (`12978:2515`, `13333:7069`). Icons by type per AC_30.01.04: documents, archives/tables, generic fallback.
   - Message text renders under the attachments in the same bubble.
   - Documents whose mime is `image/*` render as images (SDK ADR 5 sends every image as a document).
     Figma's "image sent as a file" card (`12978:2579`) therefore goes unused for now.
4. Composer input grows to 4 lines, then scrolls (AC_30.01.11). Shift+Enter / Enter already work.
5. Clicking an image opens the existing gallery (AC_30.01.07) — already true.

## Non-goals

- Upload progress percentage and cancel-upload: neither Figma nor the AC show them. The SDK supports
  `onProgress` / `signal`; the app passes neither in F2.
- Round video note (Figma `12996:94681`): receive-only and needs a BE flag (plan B3-6).
- Voice recording, the microphone slot.
- Context menu, Download, Download all (AC_30.01.09/10): feature F4.
- Drag-and-drop and paste-to-attach.
- Limits on file count/size/type: none in the AC; channel-side failures are F1's error codes.
- Width/height/thumbnail/duration from the BE: not needed — the grid uses fixed cells with cover crop.

## Anti-goals

- ui-chats must stay view-only (ui-chats ADR 0004, SDK ADR 11): it renders `ChatMessage` and calls
  intent props; it never calls `timeline.*`. The modal is UI and lives in ui-chats; sending is the app's.
- No chat rules in the app or ui-chats that belong in the SDK (what a pending message looks like is the SDK's).
- No leaked object URLs: every `createObjectURL` has an owner that revokes it.

## Approaches considered

- **Chosen: four stacked PRs** — SDK → ui-chats rendering ‖ ui-chats attach (parallel sessions) → app.
  Two ui-chats PRs touch disjoint files (history vs composer), so they run side by side and review small.
- Modal in the app: rejected — breaks "ui-chats owns chat UI"; every other ui-chats consumer would rebuild it.
- One ui-chats PR: rejected — one large review, no parallelism.
- Keep `onAttach(files)` plus a separate caption prop: rejected — the composer would push state up, and
  2+ params go in one destructured object (user convention).
- Uploading preview without SDK change (grey tile + spinner): rejected by the user in favour of a real
  blurred preview, which needs a local URL on the pending message.

## Decided design

### PR 1 — chat-web-sdk (`0.0.32`)

- `toPendingMessage` gives each pending image and document `url = URL.createObjectURL(file)`.
- The timeline revokes it when the pending message is replaced by the server message, when
  `discardUnsent` drops it, and on `dispose()`. A failed message keeps its URL (Retry re-sends the same file).
- As built (chat-web-sdk ADR 0013): URLs are revoked after any state change that drops them (the server's
  copy, not the HTTP response) and on `dispose()`; a retry sends a new message with new URLs; a failing
  create or revoke never fails the send.
- A new SDK ADR next to ADR 5: "pending attachments carry object URLs; the timeline owns their lifetime".
- Unit tests: URL present while sending; revoked on each of the three exits; retained on failure.
- Release: version bump commit on main + `gh workflow run publish.yml -f bump=none -f version_tag=latest`.

### PR 2 — ui-chats v2 rendering (`message-attachments.vue`, `scripts/attachments.ts`)

- Classify `documents[]` with `image/*` mime (except HEIC/HEIF, as today) into the image grid.
- Grid per Goals §3; "+N" = number of images beyond the third.
- `blob:` URLs count as safe.
- Sending state (`message.status === 'sending'`): blurred cells + spinner for images/GIFs; file cards
  show a spinner in place of the extension icon; video/audio show as file cards until sent.
- Extension icon mapping per AC_30.01.04, using icons that exist in ui-sdk (the builder checks what exists).
- Tests in `__tests__/` beside the code; docs `docs/pages/packages/ui-chats/v2/index.md` (Ukrainian).

### PR 3 — ui-chats v2 attach menu + modal (`chat-composer.vue` + new components)

- Contract change: `ChatAttachHandler = ({ files, caption }: { files: File[]; caption: string }) => Promise<void>`.
  Breaking for v2; this app is the only consumer.
- Paperclip → menu → hidden input (`accept="image/*,video/*"` for Photo/video, none for File, `multiple`)
  → the matching modal with the picked files and the draft as caption.
- Modal: remove per file (closes when the last file is removed), video duration from `<video>` metadata,
  previews via object URLs the modal creates and revokes on close. Enter sends, Shift+Enter is a newline,
  Esc / CANCEL / X close without sending and keep the draft.
- SEND closes the modal, clears the draft and calls `onAttach({ files, caption })`; a failed send stays
  in the history with Retry (as after F1).
- While that promise is pending, the text field stays editable, but Send, Enter-to-send and the paperclip
  are disabled (user decision 2026-12-16). Replaces today's full lock (`isAttaching` disables the field too).
  Keeps message order without an SDK send queue; the queue is a possible follow-up.
- Composer max height = 4 lines.
- i18n keys in `src/v2/locale/*` for all nine locales; tests; docs (props table, new section).

### PR 4 — agent-workspace-app

- `chatSession.sendFiles({ files, caption })` → `timeline.send({ body: caption, attachments: { type, files } })`;
  `type` stays `images` when every file is `image/*`, else `documents` (SDK allows one kind per send).
- `the-chat-thread.vue` wires the new `onAttach`.
- Amend ADR-0037 (attach intent carries the caption).
- Unit tests for `sendFiles`; mocked Playwright e2e: menu → modal → caption → send → bubble shows blurred
  then sent image; File path shows a file card.
- Bump `@webitel/chat-web-sdk` and `@webitel/ui-chats` after they publish; check first against unpublished
  ui-chats rsynced into `node_modules`.

### Calls made after the builder check

- **One message for files + caption.** The SDK's `sendDocumentMessage` posts one
  `/v1/messages/document` request with `body` and a `documents[]` array, and multi-image messages
  already arrive in history (the grid exists today). Treated as supported; verified on the stand
  during PR 4, where a split or dropped caption becomes a BE question on WS-142, not a redesign.
- **AC_30.01.05 "or in the modal"** means the modal's preview cells show blur + spinner until their
  thumbnail / video metadata is ready. Upload starts on SEND, in the chat, as decided (object URL in the SDK).

### Every PR

`/code-review high` and fix findings before pushing; Conventional Commits ending with the
`[WS-143](https://webitel.atlassian.net/browse/WS-143)` line; no amending code commits; Node v24.

## Left to the builder

- Exact component split and file names inside ui-chats.
- Which existing ui-sdk icons map to which extensions; generic fallback when absent.
- GIF detection (`image/gif` mime) and the chip inside a multi-image grid.
- Order of images vs videos vs files when one message mixes them (suggest: grid, then players, then files).
- Whether the per-cell remove control in the Photo/video modal shows on hover or always.
- Locale strings for languages other than en/uk/ru (follow the package's existing practice).
