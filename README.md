# skanyxx.com

The public website of Skanyxx: static HTML, CSS and JavaScript, served by GitHub Pages from the root of `main`.
A push to `main` goes live.

## Build and preview

Needs Node 22.7 or later and nothing else.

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
| `content/scenarios.json` | The example flows: needs, nodes, links, steps; `templates/scenario-rules.mjs` holds the rules they must follow |
| `content/cleared-scenarios.json` | The scenarios that were reviewed, written by `clear-scenarios.mjs` |
| `content/videos.json` | The videos: summary, chapters and written steps |
| `assets/video/` | `<slug>.mp4`, `<slug>.jpg` (poster) and `<slug>.vtt` (captions) |
| `assets/shots/` | Screenshots; `index.json` says which module each belongs to; shown once `clearedShots` in `content/site.json` names them |
| `templates/` | The page templates |
| `templates/flow*.mjs`, `assets/js/flow*.js` | Every example flow, the one on the home page too: the drawing is computed at build time, the run in the browser |
| `assets/js/river*.js` | The star river: course, shapes, shaders, drawing |
| `assets/css`, `assets/js`, `assets/fonts` | Styles, scripts, fonts |

Generated, never edited by hand: `index.html`, `404.html`, `modules/`, `scenarios/`, `videos/`, `sitemap.xml`, `robots.txt`.

A video appears once its files are there and `clearedVideos` in `content/site.json` names it; until then its part of the
page is left out.

A scenario appears once it is cleared: `node clear-scenarios.mjs <id>...`, or `--all-but <id>...`. The list keeps the
SHA-256 of its data, so a text changed after the review takes it off the site again. The build stops when a scenario
breaks a rule.

`assets/og.png` is a 1200 × 630 screenshot of `tools/og.html`, and
`favicon.ico` is `assets/favicon.svg` at 32 × 32, for browsers that ask for it.

## Release

```bash
node release.mjs ../skanyxx-release    # a new folder with the last commit, as it may be published
```

It leaves out `content/videos.json`, `content/scenarios.json`, `assets/shots/index.json` and the files of videos and screenshots that are not
cleared. It writes nothing when the pages are not up to date, a file is not on its list of public files, or it finds
another e-mail address, a local path or a video or scenario that is not cleared. In `clearedVideos` and `clearedShots` each entry
has the SHA-256 (`shasum -a 256`) of the file that was reviewed, so a film or picture replaced after its review stops
the release too.

Build only in the working repository: a published copy lacks those three lists, so a build there drops the videos,
screenshots and scenarios.

## Licences

Fonts (Schibsted Grotesk, Newsreader, Spline Sans Mono): SIL Open Font License, in `assets/fonts/`.
Icons: Lucide, in `assets/LICENSE-lucide.txt`. Marks in the river: `assets/LICENSE-icons.md`.
