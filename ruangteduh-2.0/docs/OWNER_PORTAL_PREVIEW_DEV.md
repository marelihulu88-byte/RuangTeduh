# Owner Portal Luxury Edition — Development Preview

## Preview sections
- Overview: counts from the current browser-local prototype only.
- Publication desk: approve or request revision for local demo submissions.
- Community safety: review reported comments, hide/restore, or delete demo comments.
- Homepage studio: edit hero headline, accent line, intro, and announcement preview.
- Settings: clearly identifies integrations that are not connected.

## Non-negotiable production boundaries
- The portal is a design and interaction preview, not a secure admin console.
- There is no admin login, role enforcement, or server authorization in this preview. The visible entry button must not be mistaken for production access control.
- No owner password, credentials, tokens, or real member data are embedded.
- No production Worker, Apps Script, Spreadsheet, D1, DNS, custom domain, or main branch was changed.
- CMS changes only update React state in this browser session; they do not persist to the server.

## Required before real owner launch
- Implement a single Owner identity provisioned out-of-band; do not offer public Owner/Admin registration.
- Enforce Owner role server-side for every admin API action.
- Add CSRF/session protections, login throttling, audit events, and reauthentication for sensitive actions.
- Add durable CMS revisions, preview/publish workflow, rollback, and scheduled announcements.
- Add moderation reasons, appeal/restore workflow, audit history, and report retention.
- Add verified backup/restore and health monitoring before enabling production controls.

- Mood of the Day editorial preview: edit quote, reflection question, choose a recommended public work, and keep a browser-local archive of recent entries.
