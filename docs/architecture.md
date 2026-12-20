# Architecture and project structure

```
public/              the whole app, served as-is
  index.html         stage + corner controls
  css/app.css        all styles
  js/app.js          entry point: renders the tree, dividers, edit mode, corner tools
  js/layout.js       pure layout tree model (tested)
  js/pane.js         one pane: iframe, toolbar, history, auto-refresh
  js/store.js        persistence: localStorage, layout.json default, export / import
  js/icons.js        static inline SVG icons
test/                node --test unit tests
docker/nginx.conf    nginx site config (CSP, caching, /healthz)
Dockerfile           nginx-unprivileged image, port 8080
compose.yaml         example deployment
layout.example.json  example layout file
.github/workflows/   CI: tests, multi-arch image to GHCR
docs/                agent and contributor guidelines
```

## Layout model

The layout is a binary tree (`public/js/layout.js`):

- a **pane** `{ type: 'pane', id, url, refresh }` is a leaf showing one site (`refresh` in minutes,
  `0` = off);
- a **split** `{ type: 'split', id, dir, ratio, a, b }` divides its space between `a` and `b`.
  `dir: 'row'` puts them side by side, `dir: 'column'` stacks them; `ratio` is `a`'s share.

Closing a pane replaces its parent split with the sibling. Ids exist only at runtime: `parseLayout()`
generates new ones on load and exported files leave them out (`toPortable()` in `store.js`).

## Rendering

`computeRects()` turns the tree into screen fractions for every pane and divider. `app.js` keeps one
`Pane` per pane id and one divider element per split id inside a single `#stage`, positioned
absolutely. A render only creates, removes or repositions elements; it never moves an iframe to a new
parent, because that reloads it.

Data flow: user action → pure function in `layout.js` → `setRoot()` in `app.js` → save to
localStorage (`store.js`) → `render()`. Divider drags render on every move and save once at the end.

## Persistence

The layout belongs to the browser showing it (localStorage key `dashboard.layout.v1`). With no saved
layout, `store.load()` fetches an optional `layout.json` beside `index.html`, then falls back to a
single empty pane. There is no server-side state; the image is static files only.

## Browser limits that shape the design

- Sites that send `X-Frame-Options` or CSP `frame-ancestors` cannot be framed.
- Navigation inside a cross-origin iframe is invisible to the page, so pane history only tracks URLs
  set from the toolbar, and reload goes back to the pane's URL.
- An `https` dashboard cannot frame `http` sites (mixed content).
