# BARAKO

An interactive, mobile-first exploration of Batangas, Philippines — the next generation of [Barako Trails](https://github.com/kyleooi443/Barako-Trails). Plain HTML5, CSS3 and vanilla JavaScript; no framework, no build step.

**Experience. Explore. Belong.**

## Run locally

Serve the folder (needed for IndexedDB and the microphone on some browsers):

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. The map needs an internet connection (Leaflet from unpkg, OpenStreetMap tiles).

## What's inside

| Feature | Where |
|---|---|
| Cinematic hero, editorial intro | `index.html` |
| Scroll-driven Batangas Trail — six stops + a coffee interlude, sticky trail bar, progress | `scripts/journey.js` |
| Challenges: scratch to reveal, brew your barako (drag or arrow buttons), geographic parallax, cultural trivia, listen (Anilao), find on the map (Laiya) | `scripts/challenges.js` |
| Digital passport — 7 stamps, each tied to a completed checkpoint, never to scrolling past | `scripts/passport.js` |
| Leaflet/OSM map — 9 destinations, category filters, search, inspector sheet/side panel | `scripts/map.js` |
| Pin a Memory — 4-step sheet: place or custom pin, photo, story, soundscape (record, upload, Spotify/YouTube link) | `scripts/memories.js` |
| Synthesized soundscapes + audio player | `scripts/audio.js` |
| Sheets, toasts, confirm dialog, DOM builder | `scripts/ui.js` |
| Content, coordinates, trivia, credits | `scripts/data.js` |

Styles: `styles/main.css` (tokens, layout), `components.css`, `animations.css`, `responsive.css` (mobile-first; tab bar below 900 px, top nav above).

## Fonts — action needed

**Barabara is not bundled.** The CSS declares it via `@font-face` and looks for:

```
assets/fonts/Barabara.woff2
assets/fonts/Barabara.otf
```

Add your licensed file under one of those names. Until then, display text falls back to the system display face (SF Pro on Apple devices), and the browser logs a 404 for the missing font files. Interface text uses the system stack (SF Pro where available). Playfair Display italic, carried over from Barako Trails, is kept for editorial accents only.

## Persistence — what is and isn't real

- **Passport progress:** `localStorage`, this browser only.
- **Memories:** IndexedDB, this browser only. Photos are re-encoded to ≤1600 px JPEG on the device, which also strips EXIF/GPS. Nothing is uploaded; other visitors can't see your memories. The UI says this wherever it matters.
- **Samples:** two memories are labelled "Sample content". They are not real contributors.
- **Production path (not built):** Supabase (Postgres + Storage) with Row Level Security, server-side MIME/size validation, moderation (`moderation_status` is already in the record), and rate limiting. Client-side validation here (MIME + magic bytes + size + duration) is a convenience, not a security boundary.

## Content & data notes

- Coordinates were checked against OpenStreetMap Nominatim (Nov 2026). The Taal Volcano point is the Talisay lakeshore — Volcano Island is a Permanent Danger Zone.
- The Sombrero Island entry uses a photo of Masasa Beach (also in Tingloy), and says so. No licensed photo of Sombrero Island itself is bundled yet.
- The "Food & Local Culture" category is represented by Lipa (kapeng barako), added as a 9th map point so that filter isn't empty.
- Soundscapes are synthesized in the browser (Web Audio). They are not field recordings, and are labelled that way.
- Spotify/YouTube links only accept official URL shapes, are rebuilt as official embed URLs (`open.spotify.com/embed`, `youtube-nocookie.com/embed`), and load only after the viewer taps "Load player".
- Photographs: Wikimedia Commons (CC BY / CC BY-SA / CC0), from the Barako Trails collection, recompressed. Credits: footer → *Photo credits*.

## Accessibility

Semantic landmarks, skip link, visible focus, native `<dialog>` sheets with focus return, keyboard-operable map markers (Enter/Space), search combobox with arrow keys, button alternatives for every drag/scratch interaction, `prefers-reduced-motion` honoured, safe-area insets throughout, inputs at 16 px to avoid iOS zoom.

Not affiliated with the Provincial Government of Batangas.
