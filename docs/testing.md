# Testing

## Unit tests

- `npm test` runs `node --test test/*.test.ts` with Node's built-in runner and `node:assert/strict`.
	Node strips the types itself, so tests run on the sources with no compile step and no test
	dependencies. Node does not type-check: run `npm run typecheck` too, which covers `test/`.
- Tests live in `test/`, named `<module>.test.ts` after the module in `src/` they cover. Narrow
	layout nodes with the `asSplit()` / `asPane()` helpers rather than casting.
- Any change to `src/layout.ts` needs tests: it holds all layout logic and is pure, so it is
	cheap to test thoroughly. Cover the edge cases (last pane, clamping, untrusted input).
- `test/css.test.ts` guards `public/css/app.css`: balanced braces, no rule written twice, and the
	edit-mode toggle styling. Keep it passing when restyling; extend its parser if the CSS gains
	`@media` blocks or nesting.
- Modules that touch the DOM (`app.ts`, `pane.ts`) are not unit tested. Keep logic out of them and
	in `layout.ts` or `store.ts` where it can be tested.

## Checking the UI

For UI changes, run the app and check it in a browser, in both edit and view mode:

1. Build and serve `dist/` (`npm start`) and open it.
2. Check: split both ways, drag a divider, close a pane, swap and rotate, reload (↻), the browser's
	Back after clicking a link inside a pane (it must undo only that click), reload the
	page (the layout must come back), and that existing iframes do not reload when the layout
	changes.
3. In view mode with two or more panes, maximise and restore one with the button and with `Esc`:
	no iframe may reload, and reloading the page or entering edit mode must show the normal layout.
4. Frame at least one page from a different origin (e.g. `localhost` vs `127.0.0.1`), since
	cross-origin behaviour is what real dashboards hit.

## Image

When the Dockerfile or `docker/nginx.conf` changes, build and run the image (`docker build -t
dashboard . && docker run --rm -p 8080:8080 dashboard`) and check the page, `/healthz`, and the
response headers. CI also builds the image on every pull request.
