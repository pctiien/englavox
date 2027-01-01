# H1b UI Mockups — History, Privacy & Resume (Owner Review)

**Status:** design deliverable for owner review. No H1b product code has been written. H1b UI
implementation must not start until the owner explicitly approves these mockups and a separate
implementation goal is created.

**UI impact:** Large — new History tabs and detail routes, a new Privacy & Data screen, new
confirmation dialogs and a resume-session flow.

**Revision 2 — 2027-01-01:** after owner feedback, the roleplay detail now shows “Tiếp tục phiên này”
for **every** session, including ended sessions. D2 and M2 were updated; the reopen semantics are
explained in §3 and §6 and still need the owner's confirmation.

- Source of truth: [`englavox_h1b_history_privacy_mockups.html`](englavox_h1b_history_privacy_mockups.html)
- Captured PNGs: `englavox_h1b_<artboard-id>.png` in this directory (17 boards).
- Capture helper: [`scripts/capture_h1b_mockups.mjs`](scripts/capture_h1b_mockups.mjs)

## 1. What is being proposed

H1b adds the UI over the H1a learner data: the history screens that read roleplay transcripts and
mock sessions, the privacy/data controls for learner data and voice recordings, and the ability to
resume an unfinished roleplay call.

| Area | Route (proposed) | Entry point |
| --- | --- | --- |
| Speaking history (unchanged) | `/history` | Sidebar → Lịch sử |
| Roleplay history tab | `/history?tab=roleplay` | History tab “Roleplay” |
| Roleplay transcript detail | `/history/roleplay/[sessionId]` | Open a roleplay row |
| Mock history tab | `/history?tab=mock` | History tab “Thi thử” |
| Mock session detail | `/history/mock/[sessionId]` | Open a mock row |
| Privacy & data | `/account/data` | Tài khoản → “Dữ liệu học tập của bạn” |
| Resume flow | `/roleplay` + existing call room | Pinned resume card |

The existing `/history` speaking list, its filters, and the existing `/roleplay` scenario grid keep
working. The tab is a view switch, not a route rename; `/history` remains the default entry. No
quota, pricing, payment, grading prompt or worker contract is touched.

### 1.1 Why export and delete exist

These are user-control features, not a scoring or retention feature. Concrete value:

- **Transparency:** a learner can see and download what EnglaVox keeps about their learning
  (profile, vocabulary/SRS, roleplay transcripts, mock attempts, learning events).
- **Backup and portability:** a learner can keep a personal copy before resetting a device, moving
  accounts, or taking a break; the JSON can be read by the learner or shared with a teacher.
- **Privacy control:** transcripts and voice recordings are personal data. A learner may want to
  remove an old roleplay conversation or a recording they no longer want stored while keeping their
  account and graded results.
- **Safe destructive actions:** exporting before deleting gives the learner a recovery copy.
- **Compliance readiness:** access, deletion and portability controls support common personal-data
  rights under the personal-data-protection rules applicable to EnglaVox's markets; this needs
  legal review and is not a claim of full compliance.

Scope limits that must be stated in the UI and to the owner:

- “Xóa dữ liệu học tập” is **partial deletion** of H1a learner data. It is not account deletion and
  does not erase graded speaking submissions, recordings, payments, login or audit records. Full
  erasure/account deletion is a larger future flow, not H1b.
- The H1b export is JSON for learning data. Audio is downloadable one recording at a time; a
  ZIP export that includes audio (which would be needed for full portability) is a possible later
  addition and is not assumed here.
- If the owner sees low value in the privacy slice, it can be split out of H1b and deferred; the
  history and resume work does not depend on it. That is a scope decision, not a code decision.

## 2. Artboards

### Desktop

| Board | File | Shows |
| --- | --- | --- |
| D1 | `englavox_h1b_d1-roleplay-history.png` | History tabs, active session pinned, ended sessions, roleplay filters. |
| D2 | `englavox_h1b_d2-roleplay-detail.png` | Ended transcript with “Tiếp tục phiên này”, “Bắt đầu phiên mới”, delete, metadata and text-only notice. |
| D3 | `englavox_h1b_d3-roleplay-active.png` | Unfinished session detail with resume / end-and-save. |
| D4 | `englavox_h1b_d4-mock-history.png` | Mock tab with completed and unfinished attempts. |
| D5 | `englavox_h1b_d5-mock-detail.png` | Questions grouped by Part, links to existing grading; no new scoring. |
| D6 | `englavox_h1b_d6-privacy.png` | Privacy page: summary counts, export, delete learning data, recordings. |
| D7 | `englavox_h1b_d7-delete-modal.png` | Delete-learning-data dialog with explicit consent and “what is kept” list. |
| D8 | `englavox_h1b_d8-resume-card.png` | Roleplay picker with the pinned active-session card. |
| D9 | `englavox_h1b_d9-states.png` | Loading, empty, error and toast states. |
| D10 | `englavox_h1b_d10-dark-privacy.png` | Privacy page in dark mode using the app dark tokens. |

### Mobile (390 px)

| Board | File | Shows |
| --- | --- | --- |
| M1 | `englavox_h1b_m1-roleplay-history.png` | Mobile roleplay history with pinned active card. |
| M2 | `englavox_h1b_m2-roleplay-detail.png` | Mobile transcript and metadata. |
| M3 | `englavox_h1b_m3-privacy.png` | Mobile privacy, export/delete cards and recording rows. |
| M4 | `englavox_h1b_m4-resume-card.png` | Mobile resume card and conflict notice on a scenario card. |
| M5 | `englavox_h1b_m5-delete-modal.png` | Mobile delete confirmation as a bottom sheet. |
| M6 | `englavox_h1b_m6-mock-history.png` | Mobile mock history. |
| M7 | `englavox_h1b_m7-mock-detail.png` | Mobile mock detail and grading links. |

The mobile shell uses the existing 64 px icon rail, topbar and content padding; the desktop shell
uses the existing 240 px sidebar and topbar. Sidebar active states are “Lịch sử” for History and
“Tài khoản” for `/account/data`.

## 3. Roleplay history

### Data

- List: `GET /api/v1/learner/roleplay/sessions` (H1a). Each row shows scenario title, CEFR level,
  start time, message count and `ended_at`.
- Detail: `GET /api/v1/learner/roleplay/sessions/{id}` (H1a) returns the session and ordered messages
  (`role`, `content`, `seq`, `created_at`).
- The list is sorted by `started_at` descending. Rows with `ended_at == null` are “Phiên đang dở”
  and are pinned above ended rows. Only one active session should be offered at a time; if more
  than one exists from older data, the most recently updated one is pinned and the rest stay in
  normal order with a “Đang dở” chip.
- If there is no active session, the pin row and resume card disappear; no placeholder is left.

### List behavior

- Tabs: “Luyện nói” (existing), “Roleplay”, “Thi thử”. Counts are the loaded totals. Tabs use
  `role="tablist"` / `role="tab"` and Left/Right/Home/End keyboard navigation.
- Filter chips: Tất cả / Đang dở / Đã kết thúc. Filtering is client-side over the fetched list and
  does not reset the scroll position of the page to the top.
- A full row opens the detail; the chevron is part of the row target, not a separate button.
- Delete is not offered on the list row. It lives in the detail screen to avoid accidental loss.
- Empty, loading and error states follow D9. Existing cached rows stay visible during a background
  refresh; a background refresh failure does not replace them with an error panel.

### Detail behavior

- Ended: title, status chip, level, topic, started/ended time, message count, “Tiếp tục phiên này”,
  “Bắt đầu phiên mới”, and delete. Continuing an ended session **reopens the same session** (see
  §6); it does not copy the transcript into a new row.
- Active: a callout plus “Tiếp tục cuộc gọi” and “Kết thúc & lưu”. “Tiếp tục cuộc gọi” restores the
  transcript and enters the existing focus call room at the last message; the existing camera and
  microphone behavior is unchanged.
- “Kết thúc & lưu” calls `POST /api/v1/learner/roleplay/sessions/{id}/end`, keeps the transcript,
  updates the screen to the ended state, and shows “Đã kết thúc phiên roleplay”. It does not delete
  the transcript.
- “Xóa phiên” opens the same destructive confirmation pattern as the delete dialog (title
  “Xóa phiên roleplay?”). Deleting a transcript is permanent. If it was the active session, the
  resume card disappears from `/roleplay` after sync.
- The transcript is text only. The UI never shows a roleplay audio player or download control.
- Long transcripts scroll inside the page; the info card is sticky on desktop. On mobile it follows
  the transcript (M2). Messages are rendered in `seq` order and preserve line breaks.
- Timestamps are local time (Asia/Ho_Chi_Minh default), with “Hôm nay”, “Hôm qua” and absolute dates
  after that.

### Starting a new scenario while one is active

The confirmation appears when the user presses “Bắt đầu gọi” on a different scenario while an
active session exists. It is a dialog, not a silent overwrite:

- Title: “Bạn đang có một phiên roleplay dở”
- Body names the active scenario and offers: “Tiếp tục phiên đang dở” (primary), “Kết thúc phiên cũ
  & bắt đầu phiên mới” (outline), “Hủy”.
- “Kết thúc phiên cũ” marks the old transcript ended and then starts the new scenario. It never
  deletes the old transcript.
- Selecting the same scenario can resume it directly; no duplicate active session is created.

## 4. Mock-test history

- Data: `GET /api/v1/learner/mock-sessions` (H1a) with `mode`, `status` (`running` / `completed`),
  `questions`, `answers`, `created_at`.
- Mode labels: `full` → “Thi thử · Full test”; `part1` → “Thi thử · Part 1”; `part2` →
  “Thi thử · Part 2”; `part23` → “Thi thử · Part 2 & 3”; unknown values fall back to the raw mode.
- Status: `completed` → “Đã hoàn thành”; `running` → “Chưa hoàn thành”. A running mock is not
  resumable in H1b; the list and detail are read-only history. Starting a new one always creates a
  new attempt.
- Detail groups questions by Part in the order stored. Each answered question links to the existing
  graded attempt using its `jobId`; unanswered questions show “Chưa trả lời”. H1b does not compute,
  average or re-score bands. If a job has no result yet, the link area shows “Chưa có bài chấm”.
- Individual deletion follows the same destructive confirmation as roleplay. The mock-session record
  is removed; graded speaking submissions remain in speaking history and recordings (if any) remain
  under Privacy.
- Empty/loading/error match D9. “Tạo bài thi thử” / “Làm bài khác” navigates to `/mock`.

## 5. Privacy & data

### Scope of data on the page

- **Dữ liệu học tập** = H1a learner data: profile/goals, vocabulary notebooks/entries, flashcard
  reviews, mock sessions, roleplay sessions/messages and learning events.
- **Bản ghi âm giọng nói** = audio files belonging to speaking submissions, listed separately.
- **Không bị xóa bởi “Xóa dữ liệu học tập”**: account, login, graded speaking submissions (bands
  and feedback), payment orders and subscription history.
- Counts come from the existing learner APIs plus the speaking history; the stat row shows the live
  counts and the recordings count is the number of submissions with audio.

### Export

- “Xuất dữ liệu (JSON)” downloads one JSON file (UTF-8, `Content-Disposition` filename such as
  `englavox-learning-data-2027-01-01.json`).
- Contents: schema version, exported timestamp, learner profile, vocabulary + SRS state, mock
  sessions, roleplay sessions/messages, and learning events. It excludes audio blobs/URLs, email,
  auth tokens, payment/order data and internal storage identifiers that are not needed for the
  learner copy.
- While exporting: button shows a busy state and is disabled; a second click does not start a second
  download. Success shows the “Đã xuất dữ liệu học tập” toast. Failure shows “Không thể xuất dữ
  liệu” with “Thử lại” and leaves all data untouched.
- The export is generated server-side and must be authorized by the same `@AuthenticationPrincipal`
  user scope as the rest of `/api/v1/learner/**`.

### Delete learning data

- “Xóa dữ liệu học tập” opens D7 (desktop) or M5 (mobile) and does not delete anything until the
  confirmation button is pressed.
- The modal lists exactly what will be removed and what will be kept. The consent checkbox is
  required; until checked, “Xóa vĩnh viễn” is disabled. The close X, “Hủy” and Escape close the
  dialog with no change.
- “Xuất dữ liệu trước khi xóa” closes the dialog and starts the export flow.
- On confirmation: the server deletes the learner rows for the authenticated user (messages cascade
  with roleplay sessions), the client clears the learner local cache and the current list state, and
  the page refreshes its counts to zero. Success toast: “Đã xóa dữ liệu học tập”.
- Failure keeps the dialog open, announces the error, leaves data intact and allows retry. The
  button is not double-submittable while the request is in flight.
- The operation is permanent and cannot be undone by the client. It does not delete the account or
  log the user out.

### Recordings

- Rows show source (Luyện nói · Part), date/time, duration and approximate size, with Play,
  Download and Delete.
- Play streams the existing authenticated audio endpoint; a second press pauses. Download uses the
  same authorized audio source. Deleting a recording affects only the audio file.
- Delete confirmation title: “Xóa bản ghi âm này?”; body: “File âm thanh sẽ bị xóa vĩnh viễn.
  Điểm, nhận xét và lịch sử bài làm vẫn được giữ.” The row disappears after success and a toast
  confirms “Đã xóa bản ghi âm”.
- If the last recording is deleted, the recordings card shows the small empty state from D9. The
  recordings count updates in the stat row.
- Roleplay audio never appears here because roleplay stores text only.

## 6. Resume UX (active card + any-session resume)

**Rule proposed after owner feedback:** every roleplay history session can be continued. Continuing
an ended session reopens that same session; the alternative (forking a new session that copies the
old transcript) is more expensive and creates duplicate history, so it is not recommended.

- **Resume from an ended session:** the detail screen has “Tiếp tục phiên này”. It restores the
  stored transcript, enters the existing focus call room, and reopens the session: `ended_at` becomes
  null, the session returns to “Đang dở” and is pinned again. The started time stays; the old
  end-time is cleared. No new opening message is generated; the stored level and scenario are used.
  Each new turn still consumes the normal roleplay quota.
- **Resume from the active card:** the card is shown on `/roleplay` only when a roleplay session with
  `ended_at == null` exists for the current user. It is above the topic filters and scenario grid.
- Card contents: kicker “PHIÊN ĐANG DỞ”, scenario title, CEFR level, topic, start time, turn count,
  last message preview (or opening line when there is only one message), “Tiếp tục cuộc gọi” and
  “Kết thúc & lưu”.
- “Tiếp tục cuộc gọi” restores the stored transcript into the existing call room and continues the
  conversation. No new opening message is generated; the stored level is restored. If the session
  is missing or the API fails, stay on the picker and show an inline error with retry.
- **One active session still applies.** If a different session is already active and the user
  presses “Tiếp tục phiên này” on an ended session, show a confirmation: “Bạn đang có một phiên dở”
  with “Kết thúc phiên cũ & tiếp tục phiên này” and “Hủy”. The old transcript is kept, never
  deleted. If the user continues the already-active session, open it directly.
- If the server cannot reopen or restore the session, return to the detail with an inline error and
  retry; nothing is lost. On success the resume card appears on `/roleplay` after refresh.
- “Kết thúc & lưu” ends the session without opening the call room, keeps the transcript, removes
  the resume card after the list refreshes, and shows “Đã kết thúc phiên roleplay”.
- Starting a different scenario while the card exists follows the dialog in §3. Starting the same
  scenario resumes it.
- Only the active session is pinned in History; ended sessions remain in the normal list.
- The card must not show while the initial learner sync is still loading. On a fresh device it
  appears only after the server state has hydrated.

## 7. States, accessibility and motion

- Loading: skeleton rows in the list region; skeleton cards in Privacy; text in `role="status"`.
  Skeleton count is stable to avoid layout jumps. Do not render “empty” before the first request
  resolves.
- Empty: icon orb + plain-language title + one primary next action. Recording empty state has no CTA
  because the user is already in the data page.
- Error: same layout as empty with a warning orb, plain-language message and “Thử lại”. Cached data
  is never replaced by an error after a background refresh failure.
- Toasts: `role="status"` for success, `role="alert"` for errors, auto-dismiss after 6 seconds, no
  focus move. Errors that need action (export failure) also remain in the affected card until
  retried. On mobile the toast sits above the safe-area bottom inset and must not cover the primary
  action.
- Dialogs: `role="dialog"`, `aria-modal="true"`, labelled by the title and described by the warning
  copy; focus moves to the dialog, is trapped inside, and returns to the trigger on close. Escape
  closes. The destructive button is visually last and is not the initial focus. Background content
  is inert.
- Keyboard: tabs support Left/Right/Home/End; list rows and buttons have visible focus rings; the
  checkbox is a real focusable control with a label.
- Touch targets are at least 44×44 px on mobile even where the mock shows a compact visual.
- Reduced motion: no pulsing animation on the active-session dot or toasts when
  `prefers-reduced-motion: reduce` is set; only opacity transitions remain.
- Text contrast follows the existing tokens; danger actions use both colour and an icon/label so
  meaning is not colour-only. Dark mode uses the existing `.dark` tokens (D10).

## 8. Backend work H1b will need (indicative, for a later approved goal)

H1a already provides roleplay/mock list and detail reads. The following are not part of H1a and are
listed so scope is explicit before estimating H1b:

| Need | Indicative API | Notes |
| --- | --- | --- |
| Export learning data | `GET /api/v1/learner/export` | Authenticated, user-scoped, JSON; excludes audio/email/payments. |
| Delete learning data | `DELETE /api/v1/learner/data` | Deletes the H1a learner rows for the user. Owner-review (privacy). |
| Reopen a roleplay session | `POST /api/v1/learner/roleplay/sessions/{id}/reopen` | Clears `ended_at` and returns the stored detail; 409 when another session is active, unless the client first ends it. New, not in H1a. |
| Delete a roleplay session | `DELETE /api/v1/learner/roleplay/sessions/{id}` | Messages cascade. |
| Delete a mock session | `DELETE /api/v1/learner/mock-sessions/{id}` | Or by `client_ref`; confirmed in H1b design. |
| List recordings | `GET /api/v1/learner/recordings` | Speaking submissions that still have audio. |
| Delete recording audio | `DELETE /api/v1/learner/recordings/{submissionId}/audio` | Deletes the S3 object and clears the audio reference; keeps grade/feedback. |
| Audio playback/download | Existing authenticated speaking audio endpoint | H1b can reuse it. |

The final ownership of recording/privacy endpoints (`learner` vs `speaking`) should be decided when
the H1b implementation goal is approved; the architecture proposal's dependency rules apply. The
export must not include secrets or internal S3 keys.

## 9. Copy dictionary

- Status: “Phiên đang dở”, “Đã kết thúc”, “Đang dở”, “Đã hoàn thành”, “Chưa hoàn thành”.
- Buttons: “Tiếp tục cuộc gọi”, “Tiếp tục phiên này”, “Kết thúc & lưu”, “Bắt đầu phiên mới”, “Xóa phiên”, “Làm bài khác”,
  “Xuất dữ liệu (JSON)”, “Xóa dữ liệu học tập”, “Xóa vĩnh viễn”, “Hủy”, “Thử lại”.
- Tabs: “Luyện nói”, “Roleplay”, “Thi thử”.
- Privacy: “Dữ liệu học tập của bạn”, “Bản ghi âm giọng nói”, “Không thể hoàn tác”.

## 10. Decisions requested from the owner

1. Approve the routes `/history?tab=roleplay`, `/history/roleplay/[sessionId]`,
   `/history?tab=mock`, `/history/mock/[sessionId]` and `/account/data`.
2. Approve the delete semantics: “Xóa dữ liệu học tập” removes only H1a learner data and keeps the
   account, graded speaking submissions, recordings and payment history; recordings are deleted
   separately without losing scores.
3. Approve allowing deletion of individual roleplay/mock sessions from their detail screens.
4. Approve JSON-only export with no audio/payment/email data.
5. Approve resume for **every** roleplay session by reopening the same session (clearing
   `ended_at` and returning it to “Đang dở”), one active session at a time, with the
   start-new/continue-conflict dialog. If you prefer a new forked session instead, say so before
   H1b coding starts.
6. Approve the copy and layout as shown, or list changes before H1b coding begins.

Do not implement H1b UI or create its implementation goal until this approval is explicit.

## 11. Reproducing the PNGs

The capture helper uses Chrome DevTools Protocol (Node 22+ with the built-in `WebSocket`):

```bash
# Serve nothing: the helper loads the HTML via file://. It needs a Chrome page target on :9222.
node mockups/scripts/capture_h1b_mockups.mjs
# optional: CDP_URL=http://localhost:9222/json/list node mockups/scripts/capture_h1b_mockups.mjs
```

It captures every `section.artboard[data-artboard]` to `mockups/englavox_h1b_<id>.png` and prints
sanity checks (shell wrappers, empty apps, broken images, horizontal overflow). The committed PNGs
were captured from this HTML with those checks clean.
