# Reader and Personal Library — Development

## Reader capabilities
- Ivory reading surface with editorial serif typography.
- Structured chapter support with a table of contents and chapter jump navigation.
- Automatic pagination, page numbering, previous/next controls, keyboard arrows, and adjustable font size.
- Browser fullscreen when supported, with a graceful fallback.
- Reading progress and page bookmarks are stored locally in Development mode.
- Ruang Hening focus mode keeps the reader and essential controls visible.

## Personal Library
- Favorites, recent reading history, continue-reading position, and page bookmarks.
- Private named collections with add/remove work controls.
- Local persistence is limited to the current browser in the development preview.

## Production requirements
- Move library and reading progress to authenticated account-scoped backend storage.
- Ensure every library query is scoped to the current user on the server.
- Validate work visibility before opening reader content.
- Add chapter ordering, stable page/position anchors, and migration for older unchaptered works.
- Add browser/device testing for fullscreen, keyboard navigation, screen readers, and mobile orientation.
