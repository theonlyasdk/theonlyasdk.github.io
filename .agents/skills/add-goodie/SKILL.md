---
name: add-goodie
description: "Use when adding a new goodie (an interactive demo) to this site: create the standalone HTML demo under goodies/, create the preview image in assets/img/goodies/, add the entry to _data/goodies.yml so it appears on the Goodies page, validate, then commit and push."
---

# How to add a goodie to this site

A goodie is a standalone, self-contained demo: HTML + CSS/JS that loads its own styles and scripts directly and does **not** inherit the site layout (see `docs/GOODIE_CREATION_GUIDE.md` for the conventions). The Goodies page (`_tabs/goodies.html`) renders its cards from `_data/goodies.yml` via `assets/js/goodies.js`.

## Steps

1. **Create the demo**
   - Make `goodies/<name>/index.html` (plus `css/` and `js/` subfolders as needed), or a single standalone file like `goodies/Vidcal.html`.
   - It must run standalone: reference its own CSS/JS by relative path; do not rely on site-wide head/body styles.
   - Read `docs/GOODIE_CREATION_GUIDE.md` for the conventions (e.g. sidebar library for collapsible panels).

2. **Create the preview image**
   - Save a preview PNG as `assets/img/goodies/<name>.png` (generate it with a browser screenshot or `browser.preview`).
   - Optionally also produce `assets/img/goodies/<name>.webp` (validation warns if the webp is missing).

3. **Register the goodie in the Goodies page list**
   - Append an entry to `_data/goodies.yml`:
     - `name`: display name (e.g. "Cellular automaton").
     - `category`: reuse an existing category (`Simulations`, `Experiments`, `Demos`, `Tools`, ...).
     - `description`: one-line summary.
     - `image`: `/assets/img/goodies/<name>.png`.
     - `iframe_url`: the demo URL, e.g. `/goodies/<name>/index.html` or `/goodies/<name>.html`.
     - Optional `info:` block (`summary`, `controls`, `tech`) describing how the goodie is used.
     - Optional `credits:` block when the goodie uses third-party work.
   - The card opens the `iframe_url` in the viewer.

4. **Validate**
   - From the repo root: `ruby tools/validate_site.rb` — every entry needs non-empty `name`, `category`, `description`, `image`, and local `image`/`iframe_url` paths must exist on disk.

5. **Commit and push**
   - `git add goodies/<name> assets/img/goodies/<name>.png _data/goodies.yml`
   - `git commit -m "<message>"` — e.g. `goodies: add <Name>`
   - `git push origin main`

## Notes

- The files under `goodies/` are not Jekyll pages — they are plain HTML. Do not expect site-wide styles to apply.
- Prefer a real screenshot for the preview; without one the card falls back to a "Preview unavailable" note (see `imageFallback` in `assets/js/goodies.js`).
- Commit only the goodie-related files; leave unrelated uncommitted changes (if any) untouched.
