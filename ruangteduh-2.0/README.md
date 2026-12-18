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
