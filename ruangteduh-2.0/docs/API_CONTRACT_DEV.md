# Development API Contract

This contract is a design and implementation boundary for the isolated 2.0 environment. It is not deployed and has no production endpoint.

## Request and response conventions

- Base path: `/api/v1` (development only).
- JSON request and response bodies use UTF-8.
- Every response uses the envelope:
  ```json
  { "ok": true, "data": {}, "requestId": "dev-request-id" }
  ```
- Errors use:
  ```json
  { "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "Input tidak valid", "details": {} }, "requestId": "dev-request-id" }
  ```
- Never return password hashes, session token hashes, internal secrets, or private contact data.
- Client-provided role, owner ID, moderation status, and publication status are never trusted.

## Planned routes

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | /health | Public | Development service health |
| GET | /public/works | Public | Published + public works only |
| GET | /public/works/{workId} | Public | One published + public work |
| POST | /auth/register | Public | Register with email verification flow |
| POST | /auth/login | Public | Sign in; server-side rate limits |
| POST | /auth/logout | Authenticated | Revoke current session |
| GET | /account/me | Authenticated | Current account profile |
| GET | /studio/works | Authenticated | Current author's works |
| POST | /studio/works | Authenticated | Create a private draft |
| PATCH | /studio/works/{workId} | Owner of work | Update draft; preserve revision history |
| POST | /studio/works/{workId}/submit | Owner of work | Submit a revision for review |
| GET | /admin/review-queue | Owner/Admin | Pending moderation queue |
| POST | /admin/revisions/{revisionId}/decision | Owner/Admin | Approve or request changes |
| GET | /library | Authenticated | Private reading library |
| POST | /works/{workId}/comments | Authenticated | Add comment |
| PUT | /works/{workId}/rating | Authenticated | Create/update one rating per user |
| POST | /works/{workId}/reports | Authenticated | Report abuse |

## Publication invariants

1. A new work starts as a private draft.
2. Submitting creates an immutable revision snapshot.
3. Only the owner/admin service may approve a submitted revision.
4. An approved revision may become public only when visibility is public and status is published.
5. Editing a published work creates a new pending revision; the previously approved public revision remains visible until the new revision is approved.
6. A member may edit or delete only their own work. Owner/Admin may moderate any work.
7. Public endpoints never return drafts, private works, pending revisions, or hidden comments.

## Authentication and security

- Use secure, HttpOnly, SameSite cookies for browser sessions where deployment topology permits; do not persist raw tokens in browser localStorage.
- Verify email before enabling publishing actions.
- Enforce login throttling on the server; do not rely on browser-side checks.
- Apply authorization checks to every read and write, including object ownership checks.
- Validate payload size, field length, content type, and allowed enum values.
- Use CSRF protection for cookie-authenticated state-changing requests.
- CORS allowlist must contain only the exact development origin; never use wildcard origins with credentials.
- Add request IDs, structured safe logs, and idempotency for retryable writes.
- No secrets or production service URLs may be placed in frontend source or VITE_ environment variables.

## Google Sheets adapter constraints

- Sheets are a storage adapter, not an authorization boundary.
- Apps Script must validate the caller/session and permissions for every action.
- Batch operations and use LockService for critical uniqueness checks and multi-step writes.
- Keep development and staging spreadsheet IDs and Apps Script deployments separate from production.
- Do not assume Sheets offers database transactions or unique constraints; enforce them in the service layer and verify after writes.

## Development gateway mapping

The browser-facing contract uses REST-style paths. The Apps Script Development Web App currently exposes query actions:
- `GET ?action=public_works` maps to `GET /api/v1/public/works`; forward `q`, `category`, `mood`, `page`, and `pageSize` as query parameters.
- `GET ?action=public_work&id={workId}` maps to `GET /api/v1/public/works/{workId}`; the gateway must safely encode the ID and forward it as `id`.
- `GET ?action=health` maps to `GET /api/v1/health`.

These mappings are a gateway implementation requirement, not an assertion that the gateway already exists. Do not put the Apps Script deployment URL or any secret in browser source. The Apps Script endpoint is currently read-only for these routes.

## Status

- Implemented in the isolated Apps Script Development source: `GET ?action=health` (read-only). It validates the Development spreadsheet name and all 28 schema headers, and returns a safe JSON envelope with a request ID.
- Implemented in the isolated Apps Script Development source: `GET ?action=public_works` (read-only). It returns only rows from `POSTS` where `visibility=public` and `status=published`, with search/filter/pagination; it does not expose user IDs, email addresses, drafts, or private works. This route is committed to the Development branch but must be added to the separate Development Apps Script and redeployed before use.
- Implemented in the isolated Apps Script Development source: `GET ?action=public_work&id=...` (read-only). It returns one work only when `visibility=public` and `status=published`, plus its chapter rows from `POST_CHAPTERS`; missing, private, draft, and pending works return `NOT_FOUND`. This route is committed to the Development branch but must be added to the separate Development Apps Script and redeployed before use.
- The health endpoint is committed to `ruangteduh-2.0-dev` but has **not** been deployed as a Web App or connected to the frontend.
- Authentication, gateway, remaining routes, and the production migration are not implemented.
- The spreadsheet adapter is currently used only for read-only health/schema validation; no public write API exists.


## Additional 2.0 feature routes (planned)

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | /account/profile | Authenticated | Read private member profile |
| PATCH | /account/profile | Authenticated | Update pen name, bio, avatar metadata, and privacy |
| GET | /authors/{authorId} | Public | Read explicitly public author profile |
| POST | /authors/{authorId}/follow | Authenticated | Follow author |
| DELETE | /authors/{authorId}/follow | Authenticated | Unfollow author |
| GET | /account/following | Authenticated | List followed authors |
| GET | /account/notifications | Authenticated | Paginated private notification inbox |
| POST | /account/notifications/{notificationId}/read | Recipient only | Mark one notification read |
| POST | /account/notifications/read-all | Authenticated | Mark all own notifications read |
| DELETE | /account/comments/{commentId} | Comment owner | Delete own comment or reply |
| POST | /comments/{commentId}/replies | Authenticated | Reply to visible comment |
| POST | /comments/{commentId}/reports | Authenticated | Report a comment with reason |
| GET | /admin/reports | Owner only | Review abuse reports |
| POST | /admin/reports/{reportId}/decision | Owner only | Hide, restore, dismiss, or delete target |
| GET | /account/library | Authenticated | Favorites, collections, history, bookmarks |
| PUT | /account/library/favorites/{workId} | Authenticated | Add/remove favorite |
| PUT | /account/library/bookmarks/{workId} | Authenticated | Save reading position/bookmark |
| GET | /discovery/search | Public | Indexed public work search with filters and pagination |
| GET | /editorial/mood-of-day | Public | Current approved daily editorial card |
| GET | /editorial/mood-archive | Public | Approved historical daily cards |
| GET | /admin/editorial/mood | Owner only | Manage Mood of the Day |
| PUT | /account/preferences | Authenticated | Save atmosphere, reader, and audio preferences |
| GET | /admin/cms | Owner only | Read editable homepage content |
| PUT | /admin/cms | Owner only | Save a draft CMS revision |
| POST | /admin/cms/publish | Owner only | Publish an approved CMS revision |
| GET | /admin/overview | Owner only | Aggregated operational dashboard |
| GET | /admin/audit-log | Owner only | Paginated audit events |
| GET | /admin/backup-status | Owner only | Read verified backup history |

## Audio licensing and delivery
- Audio presets must include source type, source reference, license status, attribution, allowed territories, and expiration/review date.
- Never expose private storage keys or third-party secrets to the browser.
- Browser-generated original ambience may run locally without a media URL.
- Copyrighted commercial tracks require a valid license/authorization and a permitted streaming/delivery method before publication.
- Audio playback must be initiated by a user gesture and must provide pause/stop and volume controls.

## Owner portal and CMS rules
- The Owner portal must not be protected only by hiding a route or button in the frontend.
- Every administrative endpoint independently verifies the authenticated Owner role.
- CMS changes are versioned drafts; publish is a separate audited action with rollback support.
- Reports and moderation decisions include reason, actor, timestamp, and immutable audit metadata.
- Dashboard counts are derived server-side; never trust client-side totals.

