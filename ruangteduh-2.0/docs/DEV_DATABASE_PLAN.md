# RuangTeduh 2.0 — Development Database Plan

Status: schema blueprint only. No spreadsheet, Worker, Apps Script, D1, or production data has been changed.

## Environment isolation

- Production: existing Google Spreadsheet `DATABASE RUANGTEDUH` — read/write forbidden during development.
- Development: local mock data and test-only identifiers. It must not contain real member data, email addresses, password hashes, session tokens, or private complaints.
- Staging: a separate Google Spreadsheet and separate Apps Script deployment must be created later, only after the owner explicitly approves that setup.
- Existing Cloudflare D1 remains untouched and is not assumed to be a synchronized backup.

## Existing schema to preserve during migration

The six existing tabs and their columns are migration inputs. Do not rename, delete, reorder, or repurpose them in production.

| Existing tab | Existing columns |
| --- | --- |
| USERS | id, username, email, password_hash, display_name, role, created_at, status |
| SESSIONS | token_hash, user_id, expires_at, created_at |
| POSTS | id, user_id, type, title, content, mood, visibility, status, chapter, author_name, created_at, updated_at |
| COMPLAINTS | id, sender, category, message, status, created_at |
| APP_SETTINGS | key, value, updated_at |
| LOGIN_ATTEMPTS | key, attempts, window_started_at |

## Proposed 2.0 logical tables

These are planned logical tables, not tabs created in any spreadsheet yet.

| Table | Purpose | Key fields |
| --- | --- | --- |
| AUTHOR_PROFILES | Public author identity | id, user_id, pen_name, avatar_url, bio, visibility, created_at, updated_at |
| USER_PREFERENCES | Private personal settings | user_id, atmosphere, audio_preferences, privacy_json |
| POST_CATEGORIES | Work categories | id, name, slug, active |
| POST_CHAPTERS | Book chapters | id, post_id, chapter_number, title, content |
| POST_REVISIONS | Immutable revision snapshots | id, post_id, editor_id, revision_number, content_json, created_at |
| POST_MODERATION | Review decisions | id, post_id, revision_id, reviewer_id, decision, note, created_at |
| POST_MEDIA | Work media metadata | id, post_id, owner_id, storage_key, media_type, status |
| COMMENTS | Comments and replies | id, post_id, user_id, parent_id, content, status, created_at |
| POST_RATINGS | One active rating per user/work | id, post_id, user_id, stars, updated_at |
| FOLLOWS | Author follow relationships | id, follower_user_id, followed_user_id, created_at |
| REPORTS | Abuse and safety reports | id, reporter_id, target_type, target_id, reason, status |
| USER_FAVORITES | Saved works | id, user_id, post_id, created_at |
| BOOKMARKS | Reading positions | id, user_id, post_id, chapter_id, position_json, updated_at |
| READING_HISTORY | Reading activity | id, user_id, post_id, last_read_at |
| PERSONAL_COLLECTIONS | Private user collections | id, user_id, name, visibility, created_at |
| COLLECTION_ITEMS | Works inside collections | id, collection_id, post_id, added_at |
| NOTIFICATIONS | Private notifications | id, user_id, type, payload_json, read_at, created_at |
| MOOD_OF_DAY | Daily editorial content | id, date, quote, atmosphere, reflection, recommended_post_id, status |
| AUDIO_PRESETS | Curated audio configuration | id, name, source_type, source_reference, license_status, active |
| AUDIT_LOGS | Sensitive action history | id, actor_id, action, target_type, target_id, metadata_json, created_at |
| BACKUP_LOGS | Backup operation history | id, environment, status, location_reference, created_at |
| SYSTEM_EVENTS | Operational events | id, severity, event_type, safe_metadata_json, created_at |

## Data rules

1. Use UUIDs for new entity identifiers; never reuse an ID for a different record.
2. Store timestamps in ISO 8601 UTC. Convert to local display time in the interface.
3. Never store plaintext passwords, raw session tokens, OTPs, or API secrets in Sheets or logs.
4. Keep login email and private account data out of public author profiles.
5. A published work edit creates a new revision and returns to moderation; it must not silently overwrite the public approved revision.
6. Only approved, published, public works may appear in public discovery.
7. Prefer soft deletion with deleted_at/deleted_by and recovery history for user content. Permanent deletion requires explicit confirmation and retention-policy checks.
8. Enforce uniqueness for normalized user email, (post_id, user_id) active rating, and (follower_user_id, followed_user_id) follow pair in the service layer; Google Sheets does not provide relational unique constraints.
9. Validate all references and authorization in the API layer. Never trust a client-supplied user_id or role.
10. Batch spreadsheet reads/writes and use locking around critical multi-step operations.

## Legacy-to-2.0 mapping

- USERS → account identity; public pen-name fields live separately in AUTHOR_PROFILES.
- SESSIONS → authentication sessions; migrate only if a secure, compatible session strategy is approved. Otherwise require a fresh sign-in after cutover.
- POSTS → works; preserve IDs, author ownership, timestamps, type, mood, visibility, and status. Create a revision baseline without changing the public version.
- COMPLAINTS → existing complaint records; keep separate from new REPORTS because complaints and content-abuse reports have different workflows.
- APP_SETTINGS → reviewed settings mapped to typed settings tables; do not copy private contact values into public config.
- LOGIN_ATTEMPTS → security telemetry; retain only as long as the approved retention policy requires.

## Migration safety checklist

- Export a verified backup before any migration.
- Record source row counts and column headers.
- Map and validate every legacy row before writing.
- Test with synthetic records in Development/Staging first.
- Compare source and destination counts, IDs, ownership, visibility, and status.
- Test restore and rollback before production cutover.
- Keep production read-only for the development phase.

## Not yet done

- No new Google Sheet has been created.
- No production or staging spreadsheet has been edited.
- No Apps Script code has been deployed.
- No Cloudflare Worker or D1 resource has been changed.
- No real user data has been copied.
