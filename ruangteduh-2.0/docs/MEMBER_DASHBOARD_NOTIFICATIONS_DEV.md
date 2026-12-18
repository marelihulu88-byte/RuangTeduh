# Member Dashboard & Notification Center — Development

## Dashboard
- Member overview: local draft count, submitted work count, favorites, and followed authors.
- Latest activity preview.
- Profile and notification access remain separate from the public pen name display.

## Notification prototype
- New work submitted to review queue.
- Simulated approval or revision decision.
- Reply to a comment authored by the signed-in mock member.
- Follow-author confirmation.
- Individual mark-as-read and mark-all-as-read.
- A maximum of 60 local notifications is retained.

## Storage and security boundaries
- All notification state is browser-local and only persisted while running in Development mode.
- Mock account identity is in-memory and does not persist across reloads; therefore this is not a real multi-user notification system.
- No email, push, or cross-device delivery occurs.
- No production spreadsheet, Apps Script, Worker, D1, DNS, or `main` branch changes were made.
- Before launch, the backend must generate notifications from authoritative events, scope every notification to its recipient, authorize read/update operations, paginate the inbox, and log security-sensitive events.
- Notification messages must not expose private email addresses, credentials, tokens, or other members' private profile fields.
