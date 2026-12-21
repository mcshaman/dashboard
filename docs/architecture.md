# Architecture and project structure

```
src/                 TypeScript sources, compiled to dist/js/
├─ app.ts            entry point: renders the tree, dividers, edit mode, corner tools
├─ layout.ts         pure layout tree model and its types (tested)
├─ pane.ts           one pane: iframe, toolbar, auto-refresh
├─ store.ts          persistence: localStorage, layout.json default, export / import
└─ icons.ts          static inline SVG icons
public/              static files copied to dist/ as they are
├─ index.html        stage + corner controls
└─ css/app.css       all styles
test/                node --test unit tests, run on the .ts sources
dist/                build output (git-ignored): what nginx serves
docker/nginx.conf    nginx site config (CSP, caching, /healthz)
Dockerfile           node build stage + nginx-unprivileged image, port 8080
tsconfig.json        strict type-check of src/ and test/
tsconfig.build.json  emit settings for src/ -> dist/js/
compose.yaml         example deployment
layout.example.json  example layout file
.github/workflows/   CI: type-check, tests, multi-arch image to Docker Hub
docs/                agent and contributor guidelines
```

## Layout model

The layout is a binary tree (`src/layout.ts`):

- a **pane** `{ type: 'pane', id, url, refresh }` is a leaf showing one site (`refresh` in minutes,
	`0` = off);
- a **split** `{ type: 'split', id, dir, ratio, a, b }` divides its space between `a` and `b`.
	`dir: 'row'` puts them side by side, `dir: 'column'` stacks them; `ratio` is `a`'s share.

Closing a pane replaces its parent split with the sibling. Ids exist only at runtime: `parseLayout()`
generates new ones on load and exported files leave them out (`toPortable()` in `store.ts`).

## Rendering

`computeRects()` turns the tree into screen fractions for every pane and divider. `app.ts` keeps one
`Pane` per pane id and one divider element per split id inside a single `#stage`, positioned
absolutely. A render only creates, removes or repositions elements; it never moves an iframe to a new
parent, because that reloads it.

Data flow: user action → pure function in `layout.ts` → `setRoot()` in `app.ts` → save to
localStorage (`store.ts`) → `render()`. Divider drags render on every move and save once at the end.

A maximised pane is view state in `app.ts` (`maximisedId`), not part of the tree, so it is never
saved or exported. `maximiseRects()` gives that pane the whole screen and marks the others hidden;
they keep their size under `visibility: hidden`, so no iframe reloads. Edit mode always restores.

## Persistence

The layout belongs to the browser showing it (localStorage key `dashboard.layout.v1`). With no saved
layout, `store.load()` fetches an optional `layout.json` beside `index.html`, then falls back to a
single empty pane. There is no server-side state; the image serves static files only.

## Browser limits that shape the design

- Sites that send `X-Frame-Options` or CSP `frame-ancestors` cannot be framed.
- Navigation inside a cross-origin iframe is invisible to the page, and a page cannot step one
	frame back. The browser's Back walks one history shared by the page and all its frames, so
	it undoes the latest click in any pane. The dashboard keeps that history clean: `Pane`
	navigates with `contentWindow.location.replace()` (allowed on cross-origin frames), so new
	URLs, reloads and auto-refresh add no entries. Don't set `iframe.src` on a loaded pane, as
	that adds an entry.
- An `https` dashboard cannot frame `http` sites (mixed content).
