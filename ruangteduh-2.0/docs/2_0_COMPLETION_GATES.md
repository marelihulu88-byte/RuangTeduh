# RuangTeduh 2.0 — Completion Gates

This checklist separates completed frontend prototypes from work that must be verified in a real isolated staging environment. A feature is not considered production-complete merely because its interface exists.

## Development frontend milestones
- [x] Core responsive application shell and four atmosphere themes.
- [x] Reader pagination utility has automated edge-case unit tests in CI.
- [x] Local Writer Studio with autosaved drafts.
- [x] Mock member registration/login and public pen-name profile.
- [x] Local moderation preview for work submissions.
- [x] Reader, chapter navigation/table of contents, page navigation, fullscreen, font size, bookmarks, and reading history.
- [x] Personal Library: favorites, recent history, bookmarks, continue reading, and private collections.
- [x] Mood of the Day preview.
- [x] Community prototype: comments, replies, ratings, follows, reports, own-comment deletion.
- [x] Member dashboard and notification center preview.
- [x] Ruang Hening focus reader mode.
- [x] Browser-generated ambient sound modes with separate volume controls and explicit user playback.
- [x] Smart Discovery client-side search and filters.
- [x] Luxury Owner Portal preview: overview, publication queue, community reports, homepage CMS, Mood of the Day editor/archive, settings preview.
- [x] Typed development API client and service-operation foundation (no endpoint connected).

## Backend and integration gates — not complete
- [ ] Create a separate Development Google Spreadsheet; do not reuse production DATABASE RUANGTEDUH.
- [ ] Create a separate Apps Script project/deployment with a development-only secret and restricted origins.
- [ ] Implement authenticated API gateway and server-side authorization for every action.
- [ ] Implement email verification, secure sessions, rate limits, CSRF strategy, and account recovery.
- [ ] Implement immutable work revisions and mandatory re-review on edits to published works.
- [ ] Implement persistent comments, ratings, follows, reports, moderation actions, notifications, and library.
- [ ] Implement Owner-only portal access; no public Owner/Admin registration.
- [ ] Implement persistent CMS, Mood of the Day archive, audio license registry, maintenance mode, and announcements.
- [ ] Implement audit logs, safe logging, backups, restore drills, and retention rules.
- [ ] Expand automated coverage to integration, security, accessibility, and cross-browser tests; current unit coverage is limited to reader pagination.
- [ ] Run synthetic-data migration rehearsal and reconcile counts/IDs/ownership/status.
- [ ] Obtain explicit approval for production migration and cutover; keep production untouched until then.

## Exit criteria
RuangTeduh 2.0 may be called production-ready only after every backend/integration gate is completed, all critical tests pass, backup restoration is demonstrated, and the owner explicitly approves the production cutover. Current status: frontend development preview only.
