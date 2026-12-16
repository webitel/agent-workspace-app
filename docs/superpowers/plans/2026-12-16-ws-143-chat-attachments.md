# WS-143 Chat Attachments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Operators send photos/videos/files through a "Photo/video | File" menu and an "Attach files" modal with a caption, and every attachment type renders as in Figma, including blurred previews of their own uploads.

**Architecture:** Four stacked PRs in three repos. The SDK gives pending attachments object URLs and owns their lifetime; ui-chats v2 renders them (grid, blur, players, file cards) and owns the attach menu + modal, emitting one `onAttach({ files, caption })` intent; the app turns that intent into `timeline.send`.

**Tech Stack:** TypeScript, Vue 3 SFCs, vitest + @vue/test-utils, Playwright (mocked e2e, app only), `@webitel/ui-sdk` components (`wt-*`).

**Spec:** `docs/superpowers/specs/2026-12-16-ws-143-chat-attachments-design.md` (this repo). Figma notes + screenshots: `/Users/admin/Library/Application Support/Claude/side-session-notes/local_40b89be9-e10c-43d2-95ca-7fa8dd1eafa1/f2-figma/`. AC text: same folder, `f2-requirements.md`.

## Global Constraints

- Node v24: `export PATH="$HOME/.nvm/versions/node/v24.14.1/bin:$PATH"` before npm, vitest, git commit.
- Conventional Commits; body ends with `[WS-143](https://webitel.atlassian.net/browse/WS-143)` line, then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never amend a code commit.
- 2+ params → one destructured object; no one-letter variable names; `withDefaults` only when a default changes behaviour.
- ui-chats v2 is view-only: never calls `timeline.*` / `IMessage` / `IThread` (ui-chats ADR 0004).
- Media width 256, cell radius 8, 1px grid gaps, cover crop. 1 image 256×192; 2 images 256×96 halves; 3+ images 256×128 = left 170×128, right 85×64 over 85×63; 4+ → `#00000080` overlay "+N" on the last cell, N = count − 3. Blur 20px + 24px spinner per cell while sending.
- Modals 500 wide, padding 16, title "Attach files", label "Selected files (N)", caption 468×100, SEND + CANCEL centred. Grid/list scroll past 232px.
- Each PR: `/code-review high` and fix findings before push; docs/ADR updated; unit tests green; `typecheck`, `lint:fix`.
- Before starting, run `git fetch origin` and branch from `origin/main` in a worktree (never switch the main checkout's branch).

## Review Focus

1. **Chat switched while the modal is open or a send is pending** — modal previews are revoked on unmount; the composer lock belongs to the composer instance and never unlocks a different chat's composer. Test in Task 3.2.
2. **Same file picked twice in a row / picker cancelled** — the input resets so the second pick fires; a cancel (zero files) opens no modal. Test in Task 3.2.
3. **Pending message discarded or thread disposed before upload ends** — object URLs revoked exactly once; a late SendFailed after dispose does nothing. Test in Task 1.1.
4. **Image-mime document with an unsafe or missing URL, or HEIC** — renders as a file card, never a broken `<img>`; it is also left out of the gallery. Test in Task 2.1.
5. **Failed image message still holding a `blob:` URL** — shows F1's grey "Not sent" placeholder, not the blurred or the real preview. Test in Task 2.2.

---

## PR 1 — chat-web-sdk (repo `/Users/admin/Projects/webitel/chat-web-sdk`, branch `feat/WS-143/pending-object-urls`)

### Task 1.1: Pending attachments carry object URLs

> **As built (webitel/chat-sdk-web#100, ADR 0013):** no exported `revokePendingObjectUrls`; the timeline tracks the URLs it made and revokes each one once, after any state change that drops it (the server's copy arriving, not the HTTP response; `discardUnsent`; abort) and on `dispose()`. A retry drops the failed message and sends a new one with new URLs. Creating or revoking a URL never fails a send.

**Files:**
- Modify: `src/modules/timeline/utils/toPendingMessage.ts` (images map ~:65, documents ~:70)
- Create: `src/modules/timeline/utils/pendingObjectUrls.ts`
- Modify: `src/modules/timeline/createThreadTimeline.ts` (send failure ~:422-445, `discardUnsent` ~:447, replacement of a pending message by the server one, `dispose` ~:654)
- Test: `src/modules/timeline/__tests__/toPendingMessage.test.ts`, `src/modules/timeline/__tests__/createThreadTimeline.test.ts`
- Docs: `docs/adr/0013-pending-attachments-carry-object-urls.md`; README / docs mention of `url` on pending attachments if documented.

**Interfaces:**
- Produces: pending `ChatMessage` with `status: 'sending'` has `images[].url` / `documents[].url` = `blob:` URL from `URL.createObjectURL(file)`. Kept while `status: 'failed'`. Revoked when the message is replaced by the server message, dropped by `discardUnsent` or `SendAborted`, and on `dispose()`.
- Produces: `revokePendingObjectUrls(message: ChatMessage): void` in `pendingObjectUrls.ts` — revokes every `images[].url` / `documents[].url` starting with `blob:`.

- [ ] **Step 1: Failing tests** (`vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test/<n>')`, `vi.spyOn(URL, 'revokeObjectURL')`):
  - `toPendingMessage gives each pending image and document a blob url` → `images[0].url === 'blob:test/1'`, `documents[0].url` likewise.
  - `timeline revokes pending urls when the server message replaces the pending one` → `revokeObjectURL` called with each url once.
  - `timeline revokes pending urls on discardUnsent`, `… on aborted send`, `… on dispose`.
  - `timeline keeps pending urls on a failed send` → not revoked; failed message still has `url`.
  - `dispose then late send failure revokes nothing twice` → each url revoked exactly once.
- [ ] **Step 2:** `npx vitest run src/modules/timeline` → the new tests FAIL.
- [ ] **Step 3:** Implement; create URLs in `toPendingMessage` only (one owner), revoke via `revokePendingObjectUrls` at the four exits. Retry keeps the same message's URLs.
- [ ] **Step 4:** `npm test` → PASS; `npm run typecheck` (or the repo's equivalent) clean.
- [ ] **Step 5:** ADR 0013 (context: ADR 5, AC_30.01.05 blurred preview; decision; consequence: consumers must treat `blob:` as a safe URL). Commit `feat(timeline): give pending attachments object urls`.
- [ ] **Step 6:** `/code-review high`, fix, push, open PR. After the user's merge: version bump commit to `0.0.32` on main, then `gh workflow run publish.yml -f bump=none -f version_tag=latest`.

---

## PR 2 — ui-chats v2 rendering (repo `/Users/admin/Projects/webitel/webitel-ui-sdk`, worktree under `/Users/admin/Projects/webitel-worktrees/`, branch `feat/WS-143/ui-chats-attachment-types`)

Independent of PR 1: tests use literal `blob:` URLs.

### Task 2.1: Classification — image documents, blob URLs, grid layout

**Files:**
- Modify: `packages/ui-chats/src/v2/scripts/attachments.ts` (`isRenderableImage` :50, `classifyAttachments` :85, `collectGalleryImages` :165)
- Test: `packages/ui-chats/src/v2/scripts/__tests__/attachments.spec.ts`

**Interfaces:**
- Produces: `classifyAttachments(message)` puts `documents[]` with `image/*` mime (not HEIC/HEIF, safe URL) into the images bucket, after `message.images`; GIFs flagged (`isGif: boolean` on the image entry, from `image/gif`).
- Produces: `getImageGridLayout({ count }: { count: number }): { variant: 'single' | 'pair' | 'trio'; visibleCount: number; hiddenCount: number }` — `visibleCount = min(count, 3)`, `hiddenCount = max(count - 3, 0)`.
- Produces: `getFileIconName({ name, mime }: { name: string; mime: string }): string` — ui-sdk icon name by type group (documents, archives/tables, generic fallback per AC_30.01.04); builder picks icons that exist in `@webitel/ui-sdk`.
- `collectGalleryImages` includes promoted image documents.

- [ ] **Step 1: Failing tests:** `image-mime document renders as image`; `heic document stays a file card`; `image document with unsafe url stays a file card and is not in the gallery`; `blob url counts as safe`; `gif is flagged`; `getImageGridLayout` for counts 1→single/1/0, 2→pair/2/0, 3→trio/3/0, 7→trio/3/4; `getFileIconName` for `.pdf`, `.zip`, `.xlsx`, `.xyz`.
- [ ] **Step 2:** `npm run test:unit -w @webitel/ui-chats` (or `cd packages/ui-chats && npm run test:unit`) → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests PASS.
- [ ] **Step 5:** Commit `feat(ui-chats): render image documents as images`.

### Task 2.2: Bubble rendering — grid, blur, GIF, players, file cards

**Files:**
- Modify: `packages/ui-chats/src/v2/ui/chat-history/components/message-attachments.vue`
- Create (builder may rename): `.../components/message-image-grid.vue`, `.../components/message-file-card.vue`
- Test: `.../components/__tests__/message-attachments.spec.ts` (+ specs for new components)
- Docs: `docs/pages/packages/ui-chats/v2/index.md` (Ukrainian) — message types section.

**Interfaces:**
- Consumes: Task 2.1 functions; `message.status` (`'sending' | 'sent' | 'failed'`).
- Produces: `data-test` hooks the app e2e relies on: `chat-image-grid`, `chat-image-cell`, `chat-image-hidden-count`, `chat-attachment-sending`, `chat-file-card`.

- [ ] **Step 1: Failing tests:** `three images use the trio layout`; `seven images show +4 on the last cell`; `sending images are blurred with a spinner per cell`; `sending file card shows a spinner instead of the icon`; `sending video renders as a file card`; `failed image with blob url shows the not-sent placeholder`; `gif cell has a GIF chip`; `text renders under the attachments`; `clicking a cell opens the gallery at that image`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per Global Constraints sizes; video via `wt-vidstack-player` size SM; audio via `wt-player`; file card 40px icon, SemiBold 12 title, "66 kB • pdf" meta, cards stacked with 4px gap; order in a mixed message: grid, then players, then files.
- [ ] **Step 4:** Tests PASS; `npm run lint:fix` clean.
- [ ] **Step 5:** Docs; commit `feat(ui-chats): image grid, gif, players and file cards`.
- [ ] **Step 6:** Screenshot vs Figma (`f2-figma/02-img-component-set-all-variants.png`, `04-gif-*`, `07-*`, `09-*`) via the app's mocked e2e with this branch rsynced into the app's `node_modules/@webitel/ui-chats`; `/code-review high`, fix, push, open PR.

---

## PR 3 — ui-chats v2 attach menu + modal (repo `webitel-ui-sdk`, own worktree, branch `feat/WS-143/ui-chats-attach-modal`)

Independent of PRs 1–2: touches only `ui/chat-composer/**`, `types/index.ts`, locales, docs.

### Task 3.1: Attach intent contract + modal component

**Files:**
- Modify: `packages/ui-chats/src/v2/types/index.ts` (`ChatAttachHandler` :67)
- Create: `.../ui/chat-composer/components/attach-menu.vue`, `.../ui/chat-composer/components/attach-files-modal.vue`, `.../ui/chat-composer/scripts/formatDuration.ts`
- Modify: `packages/ui-chats/src/v2/locale/*.ts` (all nine)
- Test: `.../ui/chat-composer/components/__tests__/attach-files-modal.spec.ts`, `.../ui/chat-composer/scripts/__tests__/formatDuration.spec.ts`

**Interfaces:**
- Produces: `type ChatAttachHandler = (payload: { files: File[]; caption: string }) => Promise<void>;`
- Produces: `type AttachKind = 'media' | 'files';` — `media` = "Photo/video" (`accept="image/*,video/*"`), `files` = "File" (no `accept`).
- Produces: `attach-files-modal` props `{ kind: AttachKind; files: File[]; caption: string }`, emits `send({ files, caption })`, `close()`. Creates preview object URLs, revokes them on close/unmount.
- Produces: `formatDuration({ seconds }: { seconds: number }): string` → `0:07`, `1:05`, `1:02:03`.
- i18n keys (en): `attach.photoVideo: 'Photo/video'`, `attach.file: 'File'`, `attach.title: 'Attach files'`, `attach.selected: 'Selected files ({count})'`, `attach.captionPlaceholder: 'Add a caption'`, `attach.send: 'Send'`, `attach.cancel: 'Cancel'`; uk equivalents; other locales follow package practice.

- [ ] **Step 1: Failing tests:** `media modal shows a grid with a duration badge for videos`; `files modal lists name, size and extension`; `removing a file updates the count`; `removing the last file emits close`; `send emits files and the edited caption`; `Enter sends, Shift+Enter adds a newline, Esc closes`; `preview urls are revoked on close and on unmount`; `formatDuration` cases above.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (layouts per spec Goals §2, Figma `13580:16105` / `13334:75172`); previews blur + spinner until the image loads / video metadata arrives.
- [ ] **Step 4:** PASS. Commit `feat(ui-chats): attach files modal`.

### Task 3.2: Composer wiring and send-wait lock

**Files:**
- Modify: `packages/ui-chats/src/v2/ui/chat-composer/chat-composer.vue` (attach button + hidden input :19-37, `handleFilesPicked` :161-175, `send` :145-159, `max-height` :206-210)
- Test: `packages/ui-chats/src/v2/ui/chat-composer/__tests__/chat-composer.spec.ts` (replace "passes picked files to onAttach" :165), `.../ui/chat-thread/__tests__/chat-thread.spec.ts`
- Docs: `docs/pages/packages/ui-chats/v2/index.md` props table (`onAttach`) + "Вкладення" section; ADR in `webitel-ui-sdk/docs/adr/` only if the reviewer asks (contract change is recorded in docs).

**Interfaces:**
- Consumes: Task 3.1 types/components.
- Produces: paperclip → `attach-menu` → hidden input with the kind's `accept` → modal with picked files and the current draft as caption → on SEND: close modal, clear draft (`update:draft` ''), call `onAttach({ files, caption })`.
- While that promise is pending: textarea editable; send button, Enter-to-send and paperclip disabled; lock released on settle (resolve or reject) of the same composer instance.
- Composer input max height = 4 lines, then scroll.
- `data-test` hooks for the app e2e: `chat-attach-button`, `chat-attach-menu-media`, `chat-attach-menu-files`, `chat-attach-input`, `chat-attach-modal`, `chat-attach-caption`, `chat-attach-send`.

- [ ] **Step 1: Failing tests:** `paperclip opens the menu`; `photo/video sets accept to image/*,video/*`; `picked files open the modal with the draft as caption`; `cancelled picker opens no modal`; `picking the same file twice opens the modal twice`; `send calls onAttach with files and caption and clears the draft`; `while attaching the field stays editable but send, enter and the paperclip are disabled`; `a rejected onAttach releases the lock`; `unmount during a pending attach does not throw`; `cancel keeps the draft`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; lint clean.
- [ ] **Step 5:** Docs; commit `feat(ui-chats)!: attach menu and caption on onAttach` with a `BREAKING CHANGE: onAttach takes { files, caption }` footer above the issue link.
- [ ] **Step 6:** Screenshot modal + menu vs Figma (`f2-figma/01-*`, `10-*`, `11-*`) via app e2e with the branch rsynced; `/code-review high`, fix, push, open PR.

After PR 2 and PR 3 merge (user's say): dispatch `ui-chats.publish.yml` (bumps patch itself) → expect 26.12.10 (or .11 if published twice).

---

## PR 4 — agent-workspace-app (this worktree, branch `feat/WS-143/chat-attachments`)

### Task 4.1: `sendFiles({ files, caption })` + wiring

**Files:**
- Modify: `src/features/chats/store/chat-session.ts` (`sendFiles` :165-182)
- Modify: `src/ui/pages/modules/chats/components/the-chat-thread.vue` (`@attach` :19)
- Test: `src/features/chats/store/__tests__/chat-session.test.ts` (:681-737), `src/ui/pages/modules/chats/components/__tests__/the-chat-thread.test.ts` (:224)
- Docs: amend `docs/adr/0037-chat-session-is-the-sdk-thread-timeline.md` (attach intent carries the caption; composer waits on it).

**Interfaces:**
- Consumes: `ChatAttachHandler` from PR 3; SDK `timeline.send(params, upload?)`.
- Produces: `sendFiles({ files, caption }: { files: File[]; caption: string }): Promise<void>` → `timeline.send({ body: caption || undefined, attachments: { type, files } })`, `type` = `images` when every file is `image/*`, else `documents`. Resolves after the send settles (so the composer lock covers the upload); errors swallowed as `sendThrough` does today (failed message stays with Retry).

- [ ] **Step 1: Failing tests:** `sendFiles sends the caption as body`; `empty caption sends no body`; `all images → images, mixed → documents`; `the-chat-thread passes onAttach that forwards files and caption`.
- [ ] **Step 2:** `npx vitest run --dir src src/features/chats src/ui/pages/modules/chats` → FAIL (needs PR 3 types: rsync the PR 3 branch into `node_modules/@webitel/ui-chats` first).
- [ ] **Step 3:** Implement. **Step 4:** PASS; `npm run typecheck`, `npm run lint:fix`.
- [ ] **Step 5:** Commit `feat(chats): send files with a caption from the attach modal`.

### Task 4.2: Mocked e2e + version bumps

**Files:**
- Modify: `e2e/chat-thread.spec.ts` (media route :142; add an attach describe block)
- Modify: `package.json`, `package-lock.json` (`@webitel/chat-web-sdk` → `^0.0.32`, `@webitel/ui-chats` → published 26.12.x)

- [ ] **Step 1:** e2e tests (run with the untracked `playwright.local.config.ts`, port 5393, headless): `attach photo with caption shows a blurred cell then the sent image with the caption`; `attach a pdf via File shows a file card`; `typing works while the upload is pending, send waits`; `cancel keeps the draft`. Mock the upload + `/v1/messages/document` routes; delay the upload response to observe the blurred state.
- [ ] **Step 2:** Run against PR 1–3 branches linked/rsynced → PASS. Screenshots of each state saved to the scratchpad for the Figma comparison.
- [ ] **Step 3:** After publishes: bump deps, `npm i`, rerun unit + e2e → PASS. Commit `chore(deps): chat-web-sdk 0.0.32 and ui-chats 26.12.x`.
- [ ] **Step 4:** `/code-review high`, fix, push, open PR (body ends with the Claude Code line), bind with ccd_pr tools.

### Task 4.3: Stand check + Jira draft

- [ ] On the stand: send 1, 3 and 5 images with a caption, a video, a pdf, a zip; confirm one message each with the caption (else file a WS-142 question).
- [ ] Draft a dense Ukrainian comment for WS-143 (and a line on WS-142 if the stand shows a BE gap) with screenshots; show the full text to the user before posting.
