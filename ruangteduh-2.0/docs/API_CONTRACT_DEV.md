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

## Status

Contract drafted only. Routes, authentication, gateway, Apps Script development deployment, and spreadsheet adapter have not been implemented or deployed.
