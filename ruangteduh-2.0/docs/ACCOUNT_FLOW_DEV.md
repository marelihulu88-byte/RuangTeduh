# Development Account Flow

## Current preview

The frontend has a deliberately temporary in-memory account adapter in `src/data/mockAuth.ts`.

- Registration validates email format, pen-name length, and a minimum password length.
- Login works only for accounts registered in the same loaded page session.
- Password values are held only in the module's in-memory mock map and are never written to localStorage.
- Reloading the page clears all mock accounts and sessions.
- The current UI only creates the `member` role. It cannot create or promote an Owner/Admin.
- This is a UI-flow prototype, not real identity verification or secure authentication.

Use only fictional test email addresses and disposable test passwords. Never enter a real account password.

## Required real account behavior before beta

1. Registration must verify control of the email address before account activation.
2. Passwords must be hashed server-side with a modern password hashing algorithm and per-account salt. Never store plaintext passwords or hashes in frontend storage.
3. Login must be rate-limited server-side and return generic credential errors.
4. Sessions must be generated and revoked server-side, stored in Secure, HttpOnly, SameSite cookies where deployment allows, and protected against CSRF.
5. A member must never be able to set their own role. Owner access is provisioned out-of-band for the single designated owner and protected by stronger controls.
6. Public pen name and profile data must be separate from private login email.
7. Account recovery, email change, session expiry, logout-all, and audit events must be implemented and tested.
8. Real user accounts must be stored only in a separately approved Development/Staging backend and spreadsheet, never the production database during this phase.

## Explicit non-goals

This preview does not send email, create a Google account, connect Google Sheets, call the production Worker, or authenticate against the current live website. No production deployment has been performed.
