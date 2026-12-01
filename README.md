# Tandem

Collaborative infinite canvas. Static front end (no build step) + Supabase for auth, database and realtime.

## Setup
1. Create a free project at supabase.com.
2. SQL Editor -> paste and run `supabase/schema.sql`.
3. Authentication -> Providers -> Email. For quick testing turn off "Confirm email".
4. Project Settings -> API: copy the Project URL and anon public key into `config.js`.
5. Run locally: `python3 -m http.server 8000` and open http://localhost:8000
6. Deploy: push to GitHub, Settings -> Pages -> deploy from the main branch root.
7. Authentication -> URL Configuration: add your Pages URL as the Site URL.

## Known limitations
- Untested against a live Supabase project when written; expect to debug first run.
- Strokes and shapes appear live while drawing; text and sticky-note edits sync when you finish editing.
- Undo/redo restores a whole-canvas snapshot, so it can also revert other people's recent changes.
- Concurrent edits to the same object: last write wins.
- Removed members only lose access on their next action/refresh; role changes apply live.
- Offline IndexedDB cache is not implemented; only the camera position is cached locally.
- Avatars are stored as small data URLs in the profiles table.
