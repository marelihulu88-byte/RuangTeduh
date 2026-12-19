# RuangTeduh 2.0 — Development Workspace

This directory contains the isolated RuangTeduh 2.0 application foundation.

## Safety boundary
- This workspace is separate from the production website.
- Do not add production credentials, tokens, passwords, or private user data.
- Do not connect this workspace to the production Apps Script, Spreadsheet, Cloudflare Worker, or D1 database.
- Development and staging services must use separate credentials and separate test data.
- Production migration and domain cutover require separate explicit approval.

## Stack
- React + TypeScript + Vite for the frontend.
- A service/API layer will be added after the development backend contract is finalized.
- Google Sheets via Apps Script remains the planned initial primary data store, with a separate development spreadsheet.
- Cloudflare Worker is planned as an API/security gateway, not as a direct browser-to-database path.

## Local development
1. Install Node.js LTS.
2. Run `npm install`.
3. Run `npm run dev`.
4. Run `npm run build` before proposing a change.

No production integration is configured in this foundation.


## Current development preview modules
- Atmosphere selection: Golden Afternoon, Purple Sunset, Midnight Blue, Rainy Midnight.
- Writer Studio, local draft autosave, member/profile simulation, and work-review preview.
- Digital reader with chapter navigation, fullscreen, reading progress, bookmarks, and private collections.
- Community: comments/replies, ratings, follows, reports, and member-owned comment deletion. Comments, ratings, and reports use the isolated Development Apps Script + Spreadsheet API; follows and publication notifications are also server-backed.
- Member dashboard and notification center; publication/follow notifications are stored in the Development Spreadsheet.
- Ruang Hening and browser-generated ambient sound profiles; playback requires a user gesture.
- Smart Discovery search and category/atmosphere filters.
- Luxury Owner Portal preview for publication, community reports, homepage CMS, and Mood of the Day.

## Automated checks
- Run unit tests with `npm test`.
- Run TypeScript and Vite production build with `npm run build`.
- GitHub Actions runs dependency audit, unit tests, and build checks on the isolated development branch.

## Important status
Authentication, writer drafts, publication moderation, author follows, and publication notifications are already connected to the isolated Development Spreadsheet through Apps Script and the separate Cloudflare Development Worker. Community comments, ratings, and reports now have server-side routes and Spreadsheet persistence; Owner report moderation is connected as well. The remaining frontend-only areas (such as selected reading-library preferences, homepage CMS preview, and Mood of the Day preview) are still simulations.\n\nBefore sharing the Development site with friends, update and redeploy the Development Apps Script using the current backend/apps-script/Code.gs, then confirm the separate Cloudflare Worker deployment from branch ruangteduh-2.0-dev is Ready. Never deploy this workspace to the production domain until backup/restore tests and explicit production approval are complete.
