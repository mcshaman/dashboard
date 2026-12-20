# dashboard

A minimal, self-hosted web page that shows several websites on one screen. Made for a
display on a counter or wall: split the screen into panes, put a dashboard in each, then
hide every control so only the sites are visible.

- Split any pane left/right or top/bottom, drag the dividers to resize, swap or rotate
	a split, close a pane to merge it into its neighbour.
- Each pane has an address bar, a button to return to its URL and an optional auto-refresh.
- In view mode, all you see is a faint button in the bottom-right corner, and it fades
	out completely when nobody is touching the screen.
- No framework and no runtime dependencies: TypeScript compiled to plain ES modules, with HTML
	and CSS, served by nginx.

## Run it

```sh
docker run -d --name dashboard -p 8080:8080 --restart unless-stopped mcshaman/dashboard:latest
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

Clicked a link inside a pane by mistake? Press the browser's Back (Alt+← or ⌘[, or a mouse
back button) to undo it.

| Toolbar button | What it does |
| --- | --- |
| ↻ | Return the pane to its URL (reloads it) |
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
	mcshaman/dashboard:latest
```

See [`layout.example.json`](layout.example.json) for the format. A browser that already has
a saved layout keeps it until you press Reset.

## Things browsers will not let it do

- **Some sites refuse to be framed.** A site that sends `X-Frame-Options: DENY` or a CSP
	`frame-ancestors` rule shows as a blank or error pane. Nothing in the page can override
	that. If the site is yours, allow the dashboard's origin in `frame-ancestors`.
- **Back is for the whole screen, not one pane.** Browsers hide what happens inside another
	site's frame, so the dashboard cannot tell a pane to go back. The browser's own Back
	(Alt+← or ⌘[, a mouse back button, a back swipe) does undo a link clicked inside a
	pane, but always the most recent click on the whole screen, whichever pane it was in.
	The dashboard's own navigation (new URL, ↻, auto-refresh) adds no history, so Back only
	steps through clicks inside panes. To return one pane to its URL, use ↻ in edit mode.
	Pressing Back more times than there were clicks leaves the dashboard.
- **Mixed content.** If the dashboard is served over `https`, panes with `http` URLs are
	blocked. Serve the dashboard over plain `http` on your LAN, or put every site on
	`https`.
- **Logins inside panes** rely on the framed site's cookies. Browsers that block
	third-party cookies may log you out of framed sites. Sign in to each site directly in
	the same browser first, or allow its cookies for the kiosk browser.

## Develop

Requires Node.js 22.18+ (which runs TypeScript natively, so the tests need no compile step). The
only dependencies are dev tools: `typescript` and `@types/node`.

```sh
npm ci            # install the dev tools
npm run typecheck # tsc over src/ and test/
npm test          # unit tests (node --test runs the .ts files directly)
npm start         # build to dist/ and serve it on http://localhost:8080
docker build -t dashboard .
docker run --rm -p 8080:8080 dashboard
```

TypeScript is in `src/` and compiles to `dist/js/`; `public/` holds `index.html` and the CSS,
copied to `dist/` as they are:

| File | Role |
| --- | --- |
| `src/layout.ts` | Pure layout tree: split, close, resize, swap, rotate, rectangles, validation |
| `src/app.ts` | Renders the tree, dividers, edit mode and corner controls |
| `src/pane.ts` | One pane: iframe, toolbar, auto-refresh |
| `src/store.ts` | localStorage, `layout.json` default, export / import |
| `src/icons.ts` | Inline SVG icons |

## Releases

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the tests and
builds the image on every push and pull request. Pushes to `main` publish
`mcshaman/dashboard:latest` and `:sha-…`. Pushing a tag such as `v1.2.0`
publishes `:1.2.0` and `:1.2`.
