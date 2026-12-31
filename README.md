# For Houba — A New Year's Book of Hours

An interactive New Year's keepsake for Houba Chahmi, written to you in the second person: an illuminated midnight manuscript in four chapters plus two interludes — a mixtape and la recette du bonheur — built as a static site for GitHub Pages. No backend, no build step, no tracking. Everything on the page (photos, fonts, layout) is self-contained; the only third-party service is YouTube, and it is not contacted until you press play in the mixtape or click one of the three song cards.

**Live concept:** open the leather-bound cover, then move through

1. **The Reader** — an ivy-framed portrait and a shelf of three antique book spines. Pull a spine and a parchment folio opens with an original short tale.
2. **The Philosopher** — a portrait by the winter sea and the *Quiet Oracle*, a wheel that turns through four cited Stoic passages (Marcus Aurelius, Epictetus, Seneca), each paired with a wish for you.
3. **The Quiet** — a parchment interlude with a guided 4-4-6 breathing ritual and an optional "set a worry adrift" paper boat that sails off on a small tide.
4. **Interlude: Your Music** — a cassette-and-player mixtape with the three songs you like: Cheba Warda's *Galbi Khasah Molah*, Cheba Warda × Tchikou 22's *Gariha Tebrad*, and Lartiste feat. Awa Imani's *Chocolat*. Press play and a privacy-enhanced YouTube player (youtube-nocookie.com) opens right under the cassette; switch tracks, pause, and set the volume. Below it, three cards link straight to the same songs on YouTube as a fallback.
5. **Interlude: La Recette du Bonheur** — a taped-in recipe card built around the picture you sent once, with your verdict that the recipe for happiness is the dessert you made yourself: a bowl of strawberries, banana, kiwi and pink cream on your study desk, your pink arrow running straight past the *La Recette du Bonheur* poster to the bowl. The card retells the scene and writes the recipe out properly.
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

1. Create an empty repository on GitHub named `for-houba` (public, no README).
2. Push this folder:

   ```powershell
   git remote add origin https://github.com/<your-username>/for-houba.git
   git push -u origin main
   ```

3. In the repository: **Settings → Pages → Build and deployment → Source** → choose **GitHub Actions**.
4. The bundled workflow (`.github/workflows/pages.yml`) publishes the site on every push to `main`, and is already active at <https://safihsou.github.io/for-houba/>. A fork's URL would be `https://<your-username>.github.io/for-houba/`.

### Option B — Deploy from a branch

1. Push this folder to a GitHub repository as above.
2. **Settings → Pages → Build and deployment → Source** → **Deploy from a branch** → Branch **`main`**, folder **`/ (root)`** → **Save**.
3. Wait a minute or two; the URL appears at the top of the Pages settings.

The `.nojekyll` file is included so GitHub Pages serves every asset untouched.

### Optional: link preview image

Chat apps such as WhatsApp build a link preview from `og:*` tags. Once the site is live, add one absolute URL to `index.html` inside `<head>`:

```html
<meta property="og:image" content="https://safihsou.github.io/for-houba/assets/img/houba-city.jpg">
```

## What's inside

- No account, no cookies, no analytics, no third-party scripts, fonts or embeds loaded on page load. The worry you type is never stored or transmitted; it is discarded after the boat sails.
- **Music is silent until you press play.** Before that, the page makes zero external requests — no YouTube script, thumbnail or iframe. On the first press of Play (or a track, or the header music button), `app.js` loads the YouTube IFrame Player API and starts the selected song inside a `youtube-nocookie.com` player beneath the cassette; play/pause, track switching and volume then control it directly. If embedding fails, the player area offers a direct YouTube link.
- The three song cards below the player are plain outbound links (`target="_blank"`); they load nothing until clicked.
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
- **Music:** the `TRACKS` map at the top of `assets/js/app.js` holds the three songs (YouTube `videoId`, title, artist, side/number, short header label, blurb, watch URL) and `selected = 'galbi'` sets the default track. The cassette, screen, track buttons and outbound cards live in the `<section id="soundtrack">` block of `index.html`; keep the two in sync if you swap a song.

## Credits

- Photos: provided by Houba (cropped from her own pictures). The recipe photo (`houba-recette.*`) is the picture she sent, kept as sent and only re-encoded to JPEG/WebP.
- Fonts: Bodoni Moda, EB Garamond and La Belle Aurore, all under the SIL Open Font License, self-hosted from Google Fonts.
- Quotations: Marcus Aurelius, *Meditations* (V.16, IV.3); Epictetus, *Enchiridion* (V); Seneca, *Letters to Lucilius* (XIII). Public domain; translations are classic and lightly modernized.
- The three folio tales, the oracle wishes, the constellation wishes and the final letter were written for this site.
- Music: none is bundled. The mixtape streams three third-party YouTube videos on demand — Cheba Warda, *Galbi Khasah Molah*; Cheba Warda × Tchikou 22, *Gariha Tebrad*; Lartiste feat. Awa Imani, *Chocolat* — and links to them. All rights remain with the artists, labels and YouTube. No audio files, melodies or recordings are stored in this repository.
