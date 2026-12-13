# NewPage

![NewPage: a start page with a clock, weather, link tiles and notes](social-preview.png)

A personal, configurable start page for your browser. No account and no server: everything you set up
is saved in your own browser.

## What it does

- Random background photo on every visit (or once a day), a built-in set, or your own picture
- Clock with a selectable time zone
- Weather for a location you choose
- Link tiles with your own title, description and optional custom icon
- Notepad that saves as you type
- Drag widgets by their handle to move them, or by their bottom-right corner to resize; they snap to a grid
- Light and dark themes
- A short affirmation on each visit
- Reset everything, with a confirmation

## Run it locally

It is plain HTML, CSS and ES modules with no build step. Modules need to be served over HTTP:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy

The site is published with GitHub Pages straight from the repository; there is no build step and no
`gh-pages` package. In the repository: Settings → Pages → Source: *Deploy from a branch* → `main`, `/ (root)`.
Merging `develop` into `main` publishes a new version. The empty `.nojekyll` file tells Pages to serve the
files as they are.

It is then available at `https://g1eb.github.io/NewPage/`. [new-page.me](https://new-page.me) is an nginx
reverse proxy in front of that address, so the Pages *Custom domain* field stays empty and there is no
`CNAME` file in this repository.

`deploy/errors/` holds the static 429 and 50x pages that nginx serves itself; copy them to
`/var/www/new-page-errors/` on the server.

## Use it as your start page

- **Chrome / Edge:** Settings → On startup → Open a specific page → add the site address.
- **Firefox:** Settings → Home → Homepage and new windows → Custom URLs.
- **Safari:** Settings → General → Homepage, and set new windows and tabs to open with Homepage.

## Where data lives

| What | Where |
| --- | --- |
| Settings, links, notes, layout | `localStorage` key `new-page:v1` |
| Weather cache (30 minutes) | `localStorage` key `new-page:weather` |
| Uploaded background and link icons | IndexedDB database `new-page` |

## Third-party services

Called directly from the browser, no API keys: [Lorem Picsum](https://picsum.photos/) for photos,
[Open-Meteo](https://open-meteo.com/) for weather and city search (free tier is for non-commercial use),
and DuckDuckGo's icon service for link favicons. See [privacy.html](privacy.html).

## Project layout

```
index.html          page shell, dialogs
privacy.html        privacy statement
css/style.css       all styles, light and dark tokens
js/app.js           start-up
js/store.js         settings state + localStorage
js/idb.js           IndexedDB blob store, image shrinking
js/background.js    photo / preset / upload backgrounds
js/grid.js          snap grid and dragging
js/settings.js      settings panel
js/widgets/         clock, weather, links, notes
deploy/errors/      error pages served by nginx (not part of the site)
```
