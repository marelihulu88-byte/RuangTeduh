# RuangTeduh 2.0 — Quiet Mode, Audio & Discovery (Development)

## Ruang Hening
- Reader-only focus mode; it can be entered from the active reader and exited from the reader controls.
- The mode hides the rest of the application while preserving the reading page and essential navigation.
- Closing the reader exits focus mode.

## Audio Experience
- Five browser-generated sound profiles: Golden Hour Piano (original synthetic tones, not the JVKE track), Soft Piano (synthetic tones), Rain on Window (filtered noise), Forest Rain (band-passed noise), and Midnight Calm (low-frequency ambience).
- Optional gentle rain mix can be layered with the original piano-tone profile.
- Audio starts only after an explicit user click; there is no autoplay.
- Music-tone and nature-noise levels are independently adjustable.
- Audio preferences are persisted locally only in Development mode.
- Changing the sound profile stops the current sound; the user must press Play again.
- This prototype does not stream or reproduce JVKE's copyrighted "Golden Hour". A licensed recording or authorized arrangement is required before that track can be offered.

## Smart Discovery
- Searches public development works by title, summary, category, mood, author pen name, and published revision text.
- Filters by category and atmosphere.
- Displays only the dataset's public/published works returned by the existing repository layer.
- Search and filters are client-side in this prototype; production should move to indexed server-side search with pagination.

## Verification boundaries
- This is still a frontend prototype. Sound synthesis is browser-generated and has not been evaluated as a substitute for professional audio mastering.
- No production website, GitHub main branch, Worker, Apps Script, Google Spreadsheet, D1, DNS, or live audio account was changed.
- Before launch, test across current Chrome, Firefox, Safari, Android, and iOS; respect reduced-motion/accessibility preferences and browser audio restrictions.
- For production, persist preferences to the member account only after authenticated backend integration; do not store credentials or private account data in localStorage.
