# Cloudflare Development Gateway — RuangTeduh 2.0

## Purpose

This is a separate, read-only Cloudflare Worker gateway for RuangTeduh 2.0 Development. It forwards the public catalogue and health-check requests to the isolated Google Apps Script Development Web App.

**This file is not the production Worker.** Do not replace `secure-worker.js`, edit the production Worker named `ruangteduh-api`, change production DNS, or attach the production domain.

## Source

- Worker entry point: `backend/cloudflare/worker.js`
- Target Apps Script: standalone project `RUANGTEDUH 2.0 DEVELOPMENT`
- Target spreadsheet: `DATABASE RUANGTEDUH DEV`
- Required branch: `ruangteduh-2.0-dev`

## Routes currently supported

| Browser route | Apps Script query |
| --- | --- |
| `GET /api/v1/health` | `?action=health` |
| `GET /api/v1/public/works` | `?action=public_works` |
| `GET /api/v1/public/works/:workId` | `?action=public_work&id=:workId` |

The list route forwards `q`, `category`, `mood`, `page`, and `pageSize`. The gateway allows GET and OPTIONS only. No account, moderation, publishing, or write routes are exposed.

## Create a separate Worker (manual Cloudflare step)

1. In Cloudflare, create a **new** Worker named for example `ruangteduh-2-dev-api`.
2. Paste the contents of `backend/cloudflare/worker.js` as its entry point.
3. Add Worker variable `DEV_ALLOWED_ORIGIN` with the exact HTTPS origin hosting the Development frontend (origin only; no path or trailing slash).
4. Add Worker **Secret** `APPS_SCRIPT_DEV_URL` with the Development Apps Script Web App `/exec` URL. Do not add the production Apps Script URL.
5. Deploy this new Worker to its own `workers.dev` address. Do not add a custom production route or domain.
6. Test the health route first. The expected response identifies `RuangTeduh 2.0 Development API`, environment `development`, and the Development spreadsheet.

Do not paste the Apps Script URL into frontend source, GitHub files, `.env` files committed to Git, or public Pages settings.

## Frontend configuration

Only after the new Worker is deployed, configure the Development frontend's local/untracked environment:

```dotenv
VITE_APP_ENV=development
VITE_API_BASE_URL=https://YOUR-NEW-DEV-WORKER.workers.dev/
```

The `VITE_API_BASE_URL` value is the public gateway address, not the Apps Script URL and not a secret. Never set this to the production Worker while testing 2.0.

## Safety and limitations

- The Worker has no D1 binding and does not connect to the production Worker.
- The Apps Script URL is supplied at runtime as a Cloudflare Secret.
- CORS requires one exact HTTPS Development origin; wildcard origins are not used.
- Responses are not cached. Upstream calls time out after 10 seconds and are size-limited.
- Apps Script remains responsible for validating the Development environment and spreadsheet name.
- The current Apps Script list/detail actions are read-only. Do not add writes until authentication, authorization, CSRF strategy, and audit logging are implemented and tested.
- The current Development Apps Script deployment may still expose only the health route if the public list/detail handlers have not yet been copied into that standalone Apps Script project and redeployed. The gateway does not silently create or migrate data.

## Verification checklist

- [ ] New Worker is distinct from `ruangteduh-api`.
- [ ] `APPS_SCRIPT_DEV_URL` is the Development `/exec` URL.
- [ ] `DEV_ALLOWED_ORIGIN` is the exact HTTPS Development frontend origin.
- [ ] `GET /api/v1/health` returns a Development health envelope.
- [ ] `GET /api/v1/public/works` returns only published public works.
- [ ] A known private, draft, or pending work returns `NOT_FOUND`.
- [ ] An unapproved Origin is rejected.
- [ ] POST/PUT/PATCH/DELETE are rejected.
- [ ] No production Worker, site, spreadsheet, DNS, or Apps Script has been changed.
