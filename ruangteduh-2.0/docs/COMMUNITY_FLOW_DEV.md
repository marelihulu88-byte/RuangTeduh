# RuangTeduh 2.0 — Community Flow (Development)

## Included in this prototype
- Public work cards expose a follow-author control.
- Signed-in development accounts can post comments and threaded replies.
- One current rating per development account and work; selecting another star value updates the rating.
- A member can report a comment once per comment in the local prototype.
- Community comments, follows, ratings, and report records are stored in browser localStorage only while running in Vite Development mode.

## Important boundaries
- This is a UI/interaction prototype, not a production community service.
- Development account identities are in-memory mock identities and do not survive a page refresh.
- localStorage data is device/browser-specific and is not synchronized between members.
- Report records do not reach an Admin queue yet. No real moderation action, notification, or public comment service is performed.
- Do not use real personal information or sensitive content in this prototype.
- Production website, Worker, Apps Script, Google Spreadsheet, D1, DNS, and the `main` branch are not modified.

## Required backend behavior before launch
- Require a valid server session for comments, replies, ratings, follows, and reports.
- Enforce ownership and authorization on the server; never trust client-supplied author IDs.
- Enforce one rating per account/work with an atomic upsert and server-side range validation (1–5).
- Apply rate limits, length limits, abuse detection, and anti-spam protections.
- Add report reason selection, moderation queue, audit log, and moderator-only hide/restore actions.
- Keep email addresses private; only public pen names and explicitly public profile fields may be returned.
- Add pagination and safe text rendering for comments/replies.
- Provide data export, retention, and account deletion policies before production rollout.
