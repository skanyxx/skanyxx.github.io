# skanyxx.com

The public website of Skanyxx: static HTML, CSS and JavaScript, served by GitHub Pages from the root of `main`.
A push to `main` goes live.

## Build and preview

Needs Node 22 or later and nothing else.

```bash
node build.mjs                      # renders content/ and templates/ into the HTML pages
node check.mjs                      # links, files, ids, titles; fails when something is wrong
python3 -m http.server 4173         # then open http://localhost:4173
```

Commit the generated pages together with their sources. The same content always gives the same pages.

## Where things are

| Path | What it holds |
|---|---|
| `content/site.json` | Home page, editions, FAQ, contact |
| `content/modules.json` | One entry per module page |
| `content/videos.json` | The videos: summary, chapters and written steps |
| `assets/video/` | `<slug>.mp4`, `<slug>.jpg` (poster) and `<slug>.vtt` (captions) |
| `assets/shots/` | Screenshots; `index.json` says which module each belongs to |
| `templates/` | The page templates |
| `assets/js/river*.js` | The star river: course, shapes, shaders, drawing |
| `assets/css`, `assets/js`, `assets/fonts` | Styles, the example flow, fonts |

Generated, never edited by hand: `index.html`, `404.html`, `modules/`, `videos/`, `sitemap.xml`, `robots.txt`.

A video appears once its files are there and `clearedVideos` in `content/site.json` names it; until then its part of the
page is left out. `assets/og.png` is a 1200 × 630
screenshot of `tools/og.html`.

## Licences

Fonts (Schibsted Grotesk, Newsreader, Spline Sans Mono): SIL Open Font License, in `assets/fonts/`.
Icons: Lucide, in `assets/LICENSE-lucide.txt`. Marks in the river: `assets/LICENSE-icons.md`.
