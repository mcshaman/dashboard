# Testing

## Unit tests

- `npm test` runs `node --test test/*.test.js` with Node's built-in runner and `node:assert/strict`.
  No test dependencies.
- Tests live in `test/`, named `<module>.test.js` after the module in `public/js/` they cover.
- Any change to `public/js/layout.js` needs tests: it holds all layout logic and is pure, so it is
  cheap to test thoroughly. Cover the edge cases (last pane, clamping, untrusted input).
- Modules that touch the DOM (`app.js`, `pane.js`) are not unit tested. Keep logic out of them and
  in `layout.js` or `store.js` where it can be tested.

## Checking the UI

For UI changes, run the app and check it in a browser, in both edit and view mode:

1. Serve `public/` (`npm start`) and open it.
2. Check: split both ways, drag a divider, close a pane, swap and rotate, back/forward, reload the
   page (the layout must come back), and that existing iframes do not reload when the layout
   changes.
3. Frame at least one page from a different origin (e.g. `localhost` vs `127.0.0.1`), since
   cross-origin behaviour is what real dashboards hit.

## Image

When the Dockerfile or `docker/nginx.conf` changes, build and run the image (`docker build -t
dashboard . && docker run --rm -p 8080:8080 dashboard`) and check the page, `/healthz`, and the
response headers. CI also builds the image on every pull request.
