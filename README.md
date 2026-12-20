# dashboard

A minimal, self-hosted web page that shows several websites on one screen. Made for a
display on a counter or wall: split the screen into panes, put a dashboard in each, then
hide every control so only the sites are visible.

- Split any pane left/right or top/bottom, drag the dividers to resize, swap or rotate
  a split, close a pane to merge it into its neighbour.
- Each pane has an address bar, back, forward, reload and an optional auto-refresh.
- In view mode, all you see is a faint button in the bottom-right corner, and it fades
  out completely when nobody is touching the screen.
- No build step, no dependencies: plain HTML, CSS and ES modules served by nginx.

## Run it

```sh
docker run -d --name dashboard -p 8080:8080 --restart unless-stopped ghcr.io/mcshaman/dashboard:latest
```

Then open <http://localhost:8080> (or the server's address) on the display, ideally in
the browser's kiosk or full-screen mode. A [`compose.yaml`](compose.yaml) is included too.

Images are built for `linux/amd64`, `linux/arm64` and `linux/arm/v7`, so a Raspberry Pi
works.

## Use it

1. Tap the corner button to enter **edit mode**.
2. Type a URL in a pane's bar and press Enter.
3. Use the split buttons to add panes, and drag the blue dividers to resize them.
   Double-click a divider to make the two sides equal.
4. Tap the corner button (now a tick) to go back to **view mode**.

| Toolbar button | What it does |
| --- | --- |
| ← → | Back / forward through the URLs you entered in this pane |
| ↻ | Reload the pane's URL |
| No refresh ▾ | Reload the pane automatically every 1–60 minutes |
| ◫ / ⊟ | Split the pane left/right or top/bottom |
| ⇄ | Swap the pane with its neighbour |
| ⟲ | Rotate the split the pane is in (side by side ↔ stacked) |
| ✕ | Close the pane; its neighbour takes the space |

### Where the layout is saved

The layout is saved in the **browser's local storage**, so it belongs to the browser
showing it. In edit mode:

- **Export** downloads the layout as `layout.json`.
- **Import** loads a `layout.json`.
- **Reset** forgets the saved layout and goes back to the default.

The default layout is `layout.json` served next to `index.html`, if there is one. Mount
one into the container to set up a screen without touching it:

```sh
docker run -d -p 8080:8080 \
  -v "$PWD/layout.json:/usr/share/nginx/html/layout.json:ro" \
  ghcr.io/mcshaman/dashboard:latest
```

See [`layout.example.json`](layout.example.json) for the format. A browser that already has
a saved layout keeps it until you press Reset.

## Things browsers will not let it do

- **Some sites refuse to be framed.** A site that sends `X-Frame-Options: DENY` or a CSP
  `frame-ancestors` rule shows as a blank or error pane. Nothing in the page can override
  that. If the site is yours, allow the dashboard's origin in `frame-ancestors`.
- **Back/forward only know the URLs you typed.** Browsers hide navigation inside a
  cross-origin iframe from the page around it, so links you click inside a pane don't
  appear in its history, and reload returns the pane to its URL.
- **Mixed content.** If the dashboard is served over `https`, panes with `http` URLs are
  blocked. Serve the dashboard over plain `http` on your LAN, or put every site on
  `https`.
- **Logins inside panes** rely on the framed site's cookies. Browsers that block
  third-party cookies may log you out of framed sites. Sign in to each site directly in
  the same browser first, or allow its cookies for the kiosk browser.

## Develop

Requires Node.js 20+ for the tests only; the app itself has no dependencies.

```sh
npm test          # unit tests for the layout model (node --test)
npm start         # serve public/ on http://localhost:8080
docker build -t dashboard .
docker run --rm -p 8080:8080 dashboard
```

The code is in `public/`:

| File | Role |
| --- | --- |
| `js/layout.js` | Pure layout tree: split, close, resize, swap, rotate, rectangles, validation |
| `js/app.js` | Renders the tree, dividers, edit mode and corner controls |
| `js/pane.js` | One pane: iframe, toolbar, history, auto-refresh |
| `js/store.js` | localStorage, `layout.json` default, export / import |
| `js/icons.js` | Inline SVG icons |

## Releases

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the tests and
builds the image on every push and pull request. Pushes to `main` publish
`ghcr.io/mcshaman/dashboard:latest` and `:sha-…`. Pushing a tag such as `v1.2.0`
publishes `:1.2.0` and `:1.2`.
