# For Houba — A New Year's Book of Hours

An interactive New Year's keepsake for Houba Chahmi: an illuminated midnight manuscript in four chapters plus two interludes — a mixtape and la recette du bonheur — built as a static site for GitHub Pages. No backend, no build step, no tracking. Everything on the page (photos, fonts, music) is self-contained; the only external links are the optional YouTube cards in the mixtape section, and they load nothing until clicked.

**Live concept:** open the leather-bound cover, then move through

1. **The Reader** — an ivy-framed portrait and a shelf of three antique book spines. Pull a spine and a parchment folio opens with an original short tale.
2. **The Philosopher** — a portrait by the winter sea and the *Quiet Oracle*, a wheel that turns through four cited Stoic passages (Marcus Aurelius, Epictetus, Seneca), each paired with a wish for her.
3. **The Quiet** — a parchment interlude with a guided 4-4-6 breathing ritual and an optional "set a worry adrift" paper boat that sails off on a small tide.
4. **Interlude: Her Music** — a cassette-and-player mixtape with three original tracks synthesized live in the browser: *Raï for Houba* (darbuka, mandole, gasba-style lead), *Chocolat bounce* (marimba, woodblock, claps) and *Quiet Hours* (the ambient pad). Below it, "her own playlist" links out to the real songs: Cheba Warda ("Galbi Khasah Molah", "Gariha Tebrad"), Annie Cordy's "Cho Ka Ka O (Chaud Cacao)" and Lartiste's "Chocolat".
5. **Interlude: La Recette du Bonheur** — a taped-in recipe card built around the picture she sent once, with her verdict that the recipe for happiness is the dessert she made herself: a bowl of strawberries, banana, kiwi and pink cream on her study desk, her pink arrow running straight past the *La Recette du Bonheur* poster to the bowl. The card retells the scene and writes the recipe out properly.
6. **The Year Ahead** — six clickable stars that light a constellation and reveal six wishes. Light all six and the final letter unlocks.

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

- No account, no cookies, no analytics, no third-party scripts, fonts or embeds. The worry text she types is never stored or transmitted; it is discarded after the boat sails.
- Music is **off by default**. The speaker button in the header resumes whatever track is selected (default: *Raï for Houba*), and the mixtape player in the Interlude lets her switch tracks, pause and set the volume. All sound — the three tracks and the small chimes on pages, stars and boats — is synthesized with the Web Audio API; there are no audio files. Audio pauses in background tabs and resumes when she returns.
- The real songs are plain outbound links (`target="_blank"`); no YouTube scripts, thumbnails or iframes are loaded by the page.
- Respects `prefers-reduced-motion`: animations are stilled and reveal effects are skipped.

## Project layout

```text
houba-new-year/
├── index.html                  # All markup and copy
├── assets/
│   ├── css/style.css           # Design tokens, layout, motion, responsive, print
│   ├── js/app.js               # Interactions (vanilla JS, no dependencies)
│   ├── fonts/                  # Self-hosted woff2 (Bodoni Moda, EB Garamond, La Belle Aurore)
│   └── img/                    # Photos (jpg + webp + 720w webp), the recipe photo, and favicon
├── .github/workflows/pages.yml # Optional GitHub Actions Pages deploy
├── .nojekyll
└── README.md
```

## Customizing

- **Words:** all copy lives in `index.html`. The six constellation wishes and the four oracle quotes/wishes live in the `WISHES` and `oracles` arrays at the top of their sections in `assets/js/app.js`.
- **Photos:** replace files in `assets/img/` keeping the same names, or update the `<source srcset>` / `<img src>` pairs in `index.html`. The recipe picture is `assets/img/houba-recette.jpg` / `.webp` (363 × 630, the original size she sent) and lives in the `<article class="recipe">` block in `index.html`.
- **Colors and type:** edit the custom properties at the top of `assets/css/style.css`.
- **Breathing rhythm:** durations are in the `PHASES` array in `assets/js/app.js` (currently 4 s in, 4 s hold, 6 s out, three cycles).
- **Music:** the `Sound` module in `assets/js/app.js` holds everything audible. Track titles, side labels and blurbs are in `TRACK_META`; melodies are the `LEAD` arrays in `playRai` / `playChocolat`; tempos are the numbers passed to `startClock` (96 bpm raï, 106 bpm chocolat). The default track is `selected = 'rai'`. The playlist cards live in the `<aside class="playlist">` in `index.html`.

## Credits

- Photos: provided by Houba (cropped from her own pictures). The recipe photo (`houba-recette.*`) is the picture she sent, kept as sent and only re-encoded to JPEG/WebP.
- Fonts: Bodoni Moda, EB Garamond and La Belle Aurore, all under the SIL Open Font License, self-hosted from Google Fonts.
- Quotations: Marcus Aurelius, *Meditations* (V.16, IV.3); Epictetus, *Enchiridion* (V); Seneca, *Letters to Lucilius* (XIII). Public domain; translations are classic and lightly modernized.
- The three folio tales, the oracle wishes, the constellation wishes and the final letter were written for this site.
- Music: *Raï for Houba*, *Chocolat bounce* and *Quiet Hours* are original pieces composed for this site and synthesized with the Web Audio API. No recordings or copyrighted melodies are bundled. The "her own playlist" cards link to third-party YouTube videos that remain the property of their artists and labels: Cheba Warda, Cheba Warda × Tchikou 22, Annie Cordy and Lartiste feat. Awa Imani.
