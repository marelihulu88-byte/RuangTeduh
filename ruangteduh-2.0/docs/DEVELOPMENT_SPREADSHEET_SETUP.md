# RuangTeduh 2.0 — Development Spreadsheet Bootstrap

Status: source code prepared in the isolated Git branch. It has not been run and no spreadsheet has been created or modified.

## Purpose

Create a completely separate Google Spreadsheet named exactly **DATABASE RUANGTEDUH DEV**. The bootstrap contains six legacy-compatible tabs and 22 planned 2.0 tabs (28 total).

The script is deliberately limited:
- It has no doGet or doPost handler and is not an API deployment.
- It does not connect to the production spreadsheet, Worker, D1, or live website.
- It creates only missing tabs and empty header rows.
- If a tab already has data but its header differs, it stops and does not overwrite that tab.
- It never clears, deletes, renames, reorders, or migrates existing rows.
- Status output contains tab names and row counts only, never cell contents.

## Setup (manual owner action)

1. Create a new blank Google Spreadsheet. Name it exactly **DATABASE RUANGTEDUH DEV**.
2. Open a new standalone Apps Script project at https://script.google.com/. Do not open the production spreadsheet.
3. Copy the contents of backend/apps-script/Code.gs from this folder into the new project's editor.
4. Open Project Settings → Script Properties and add:
   - RT2_ENV = development
   - RT2_DEV_SPREADSHEET_ID = ID of the new Development spreadsheet
5. Save. Select and run setupDevelopmentDatabase. Review the Google authorization prompt and approve it only for this new project.
6. Run getDevelopmentDatabaseStatus and confirm ok: true, expectedTabs: 28, and invalidTabs: [].

Do not paste the production spreadsheet ID. Do not create a Web App deployment yet.

## Schema groups

- Legacy-compatible: USERS, SESSIONS, POSTS, COMPLAINTS, APP_SETTINGS, LOGIN_ATTEMPTS.
- Member and writing: AUTHOR_PROFILES, USER_PREFERENCES, POST_CATEGORIES, POST_CHAPTERS, POST_REVISIONS, POST_MODERATION, POST_MEDIA.
- Community and library: COMMENTS, POST_RATINGS, FOLLOWS, REPORTS, USER_FAVORITES, BOOKMARKS, READING_HISTORY, PERSONAL_COLLECTIONS, COLLECTION_ITEMS.
- Editorial and operations: NOTIFICATIONS, MOOD_OF_DAY, AUDIO_PRESETS, AUDIT_LOGS, BACKUP_LOGS, SYSTEM_EVENTS.

## Important

Creating tabs is only the database foundation. It does not yet implement registration, email verification, sessions, moderation, public APIs, or the Cloudflare gateway. Those must be implemented and tested before staging integration. Production migration and cutover remain a separate approval gate.
