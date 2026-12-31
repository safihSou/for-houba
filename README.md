# For Houba — A New Year's Book of Hours

An interactive New Year's keepsake for Houba Chahmi: an illuminated midnight manuscript in four chapters, built as a static site for GitHub Pages. No backend, no build step, no tracking, no external requests — everything (photos, fonts, sound) is self-contained.

**Live concept:** open the leather-bound cover, then move through

1. **The Reader** — an ivy-framed portrait and a shelf of three antique book spines. Pull a spine and a parchment folio opens with an original short tale.
2. **The Philosopher** — a portrait by the winter sea and the *Quiet Oracle*, a wheel that turns through four cited Stoic passages (Marcus Aurelius, Epictetus, Seneca), each paired with a wish for her.
3. **The Quiet** — a parchment interlude with a guided 4-4-6 breathing ritual and an optional "set a worry adrift" paper boat that sails off on a small tide.
4. **The Year Ahead** — six clickable stars that light a constellation and reveal six wishes. Light all six and the final letter unlocks.

## Preview locally

From this folder:

```powershell
python -m http.server 4173
```

Then open <http://127.0.0.1:4173/>. (Opening `index.html` directly also works in most browsers, but a local server matches how Pages serves it.)

## Publish on GitHub Pages

The site is plain static files, so any static host works. GitHub Pages has two simple routes:

### Option A — GitHub Actions (included workflow)

1. Create an empty repository on GitHub named `houba-new-year` (public, no README).
2. Push this folder:

   ```powershell
   git remote add origin https://github.com/<your-username>/houba-new-year.git
   git push -u origin main
   ```

3. In the repository: **Settings → Pages → Build and deployment → Source** → choose **GitHub Actions**.
4. The bundled workflow (`.github/workflows/pages.yml`) publishes the site on every push to `main`. The URL appears under **Settings → Pages** (typically `https://<your-username>.github.io/houba-new-year/`).

### Option B — Deploy from a branch

1. Push this folder to a GitHub repository as above.
2. **Settings → Pages → Build and deployment → Source** → **Deploy from a branch** → Branch **`main`**, folder **`/ (root)`** → **Save**.
3. Wait a minute or two; the URL appears at the top of the Pages settings.

The `.nojekyll` file is included so GitHub Pages serves every asset untouched.

### Optional: link preview image

Chat apps such as WhatsApp build a link preview from `og:*` tags. Once the site is live, add one absolute URL to `index.html` inside `<head>`:

```html
<meta property="og:image" content="https://<your-username>.github.io/houba-new-year/assets/img/houba-city.jpg">
```

## What she gets

- No account, no cookies, no analytics, no third-party scripts or fonts. The worry text she types is never stored or transmitted; it is discarded after the boat sails.
- Ambient sound is **off by default**; the speaker button in the header synthesizes a soft pad and chimes in the browser (no audio files to download).
- Respects `prefers-reduced-motion`: animations are stilled and reveal effects are skipped.

## Project layout

```text
houba-new-year/
├── index.html                  # All markup and copy
├── assets/
│   ├── css/style.css           # Design tokens, layout, motion, responsive, print
│   ├── js/app.js               # Interactions (vanilla JS, no dependencies)
│   ├── fonts/                  # Self-hosted woff2 (Bodoni Moda, EB Garamond, La Belle Aurore)
│   └── img/                    # Cropped photos (jpg + webp + 720w webp) and favicon
├── .github/workflows/pages.yml # Optional GitHub Actions Pages deploy
├── .nojekyll
└── README.md
```

## Customizing

- **Words:** all copy lives in `index.html`. The six constellation wishes and the four oracle quotes/wishes live in the `WISHES` and `oracles` arrays at the top of their sections in `assets/js/app.js`.
- **Photos:** replace files in `assets/img/` keeping the same names, or update the `<source srcset>` / `<img src>` pairs in `index.html`.
- **Colors and type:** edit the custom properties at the top of `assets/css/style.css`.
- **Breathing rhythm:** durations are in the `PHASES` array in `assets/js/app.js` (currently 4 s in, 4 s hold, 6 s out, three cycles).

## Credits

- Photos: provided by Houba (cropped from her own pictures).
- Fonts: Bodoni Moda, EB Garamond and La Belle Aurore, all under the SIL Open Font License, self-hosted from Google Fonts.
- Quotations: Marcus Aurelius, *Meditations* (V.16, IV.3); Epictetus, *Enchiridion* (V); Seneca, *Letters to Lucilius* (XIII). Public domain; translations are classic and lightly modernized.
- The three folio tales, the oracle wishes, the constellation wishes and the final letter were written for this site.
