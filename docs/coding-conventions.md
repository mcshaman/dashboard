# Coding conventions

## No build step, no runtime dependencies

The app is the files in `public/` exactly as served: plain HTML, CSS and native ES modules. Do not add
a bundler, framework, transpiler or npm runtime dependency; they would make the image and the code
harder to keep minimal. Dev-only tooling needs a good reason too, since `npm test` uses only Node's
built-in test runner.

## JavaScript

- ES modules with explicit `.js` extensions in imports; `const` by default; two-space indent, single
  quotes, semicolons (see `.editorconfig`).
- Keep `public/js/layout.js` pure: no DOM, no globals, no mutation of its inputs. Every layout change
  is a function that returns a new tree. This is what makes it testable under Node.
- Never move a pane's element in the DOM. Moving an iframe reloads it, so `app.js` keys elements by
  id and only repositions them. A change that rebuilds or reparents panes is a bug.
- Treat every layout as untrusted (localStorage, imported files, `layout.json`): pass it through
  `parseLayout()`, and pass every URL through `normaliseUrl()`, which allows only `http(s)` and
  same-origin paths.
- Never put user data in `innerHTML`. `icons.js` strings are static; everything else uses
  `textContent`, properties or `setAttribute`.
- Comments explain why (browser limits, non-obvious constraints), not what the next line does.

## CSS and UI

- One stylesheet, `public/css/app.css`, with colours and sizes as custom properties in `:root`.
- The UI must stay out of the way: controls appear only in edit mode (`body.editing`); view mode
  shows only the sites and the fading corner toggle.
- Styles are set from JS through `element.style` properties or classes, never `style` attributes in
  markup: the nginx CSP (`docker/nginx.conf`) does not allow inline styles or scripts.
