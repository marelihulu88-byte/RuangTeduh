# RuangTeduh 2.0 — Architecture Notes

## Initial decisions
- Frontend: React + TypeScript + Vite.
- UI: feature-oriented modules; accessible semantic HTML; responsive and reduced-motion aware.
- API: browser talks only to an API gateway; never directly to Apps Script or a database.
- Initial primary storage: Google Spreadsheet through Apps Script, using a dedicated development spreadsheet for development.
- API gateway: Cloudflare Worker, using a dedicated development Worker and secrets.
- Existing D1 and production services remain untouched. D1 is not treated as a verified backup until synchronization and restore tests exist.

## Planned layers
1. Presentation: public site, member area, Writer Studio, Reader, Admin.
2. Application services: authentication, profiles, writing, publication, reader, library, community, notifications, discovery, atmosphere, admin.
3. API/security gateway: origin policy, authentication, authorization, validation, rate limits, request size limits, audit events.
4. Data adapters: development Apps Script/Spreadsheet first; future relational database adapter only when justified.
5. Operations: logs, monitoring, backup verification, recovery and release controls.

## Data safety
- Never store plaintext passwords or session tokens in Sheets.
- Never expose login email or private library data in public endpoints.
- All user-generated content must be validated and safely rendered.
- Editing a published work creates a reviewable revision; it must not silently replace the public version.
- Public endpoints return published/approved content only.
- Use stable IDs, timestamps, idempotency and audit trails.

## Environment separation
- Local development: local-only configuration and synthetic test data.
- Staging: separate Worker, Apps Script deployment, spreadsheet and secrets.
- Production: existing services remain unchanged until a separate migration approval.

## Not implemented yet
Authentication, API clients, Apps Script endpoints, database schemas, migrations, media upload, deployment workflows, monitoring and production integration are intentionally not part of this foundation commit.
