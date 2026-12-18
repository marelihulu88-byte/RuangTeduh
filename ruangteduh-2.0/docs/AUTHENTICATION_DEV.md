# RuangTeduh 2.0 — Development Authentication

This implementation is isolated to the Development Worker and the spreadsheet named `DATABASE RUANGTEDUH DEV`.

## Implemented routes

- `POST /api/v1/auth/register`: creates a member account with status `pending_verification`; sends a one-time email verification link.
- `GET /api/v1/auth/verify?token=...`: verifies the email and activates the account.
- `POST /api/v1/auth/login`: validates credentials and creates a server-side session.
- `GET /api/v1/account/me`: validates the HttpOnly session cookie.
- `POST /api/v1/auth/logout`: revokes the current session and clears the cookie.

The Worker stores the session token only in a `Secure; HttpOnly; SameSite=Strict` cookie. The raw token is not returned to browser JavaScript. The spreadsheet stores only a SHA-256 session-token hash. Passwords are processed server-side with salted PBKDF2-HMAC-SHA256; plaintext passwords are never written to Sheets.

Registrants cannot choose a role. Registration always assigns `member`. Owner provisioning remains an out-of-band operation and no public Owner/Admin registration route exists.

## Apps Script deployment update

1. Replace the Development Apps Script project's `Code.gs` with the current file in this repository.
2. In the Apps Script project manifest `appsscript.json`, ensure the OAuth scopes include:
   - `https://www.googleapis.com/auth/spreadsheets`
   - `https://www.googleapis.com/auth/script.send_mail`
3. Save both files.
4. Run `authorizeDevelopmentMail_` once from the Apps Script editor and approve the Google permission prompt. This checks the mail permission; it does not send an email.
5. Deploy the existing Development Web App as a **new version**, preserving its existing execution/access settings.
6. The existing Worker secret `APPS_SCRIPT_DEV_URL` remains the Development deployment URL; do not change it unless the deployment URL itself changes.

Do not run `setupDevelopmentDatabase()` again. Authentication uses the existing `USERS`, `SESSIONS`, `APP_SETTINGS`, and `LOGIN_ATTEMPTS` tabs.

## Operational notes

- Email delivery depends on the Apps Script owner's Gmail/Mail quota and authorization.
- Verification links expire after 30 minutes.
- Sessions expire after 7 days.
- Login attempts are limited to five failures per email within a 15-minute window.
- Use a disposable Development email/password for testing. Never use a password that protects another important account.
- This is a Development implementation and must receive security review and abuse testing before any production use.
- The current API supports email verification, login, session validation, and logout. Password reset, verification resend, email change, and account deletion are not yet implemented.
