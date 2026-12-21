# Coding conventions

## Minimal tooling, no runtime dependencies

The app is TypeScript in `src/`, compiled file-for-file by `tsc` into native ES modules in `dist/js/`,
plus `public/` (HTML, CSS) copied as is. Do not add a bundler, framework or npm runtime dependency;
they would make the image and the code harder to keep minimal. Dev-only tooling needs a good reason
too: today it is `typescript` and `@types/node`, and `npm test` uses only Node's built-in test
runner.

## TypeScript

- ES modules; import local files with their `.ts` extension (`tsc` rewrites them to `.js`).
	`const` by default; tab indentation, single quotes, semicolons (see `.editorconfig`).

- `tsconfig.json` is strict, with `noUncheckedIndexedAccess`. Fix type errors rather than casting;
	use `as` only at a boundary with untrusted data, and narrow from `unknown` there.
- Erasable syntax only (`erasableSyntaxOnly`): no `enum`, `namespace` or constructor parameter
	properties. Node strips types to run the tests, and cannot run anything else.
- Use `import type` for type-only imports (`verbatimModuleSyntax`).
- Use union types of string literals instead of enums (e.g. `Dir`, `PaneAction`).
- Model the layout with the types in `src/layout.ts` (`LayoutNode`, `PaneNode`, `SplitNode`) and
	narrow on `type`.

## Code rules

- Keep `src/layout.ts` pure: no DOM, no globals, no mutation of its inputs. Every layout change
	is a function that returns a new tree. This is what makes it testable under Node.
- Never move a pane's element in the DOM. Moving an iframe reloads it, so `app.ts` keys elements by
	id and only repositions them. A change that rebuilds or reparents panes is a bug.
- Treat every layout as untrusted (localStorage, imported files, `layout.json`): pass it through
	`parseLayout()`, and pass every URL through `normaliseUrl()`, which allows only `http(s)` and
	same-origin paths.
- Never put user data in `innerHTML`. `icons.ts` strings are static; everything else uses
	`textContent`, properties or `setAttribute`.
- Comments explain why (browser limits, non-obvious constraints), not what the next line does.

## CSS and UI

- One stylesheet, `public/css/app.css`, with colours and sizes as custom properties in `:root`.
- The UI must stay out of the way: controls appear only in edit mode (`body.editing`); view mode
	shows only the sites, the fading corner toggle and each pane's fading maximise button.
- Styles are set from JS through `element.style` properties or classes, never `style` attributes in
	markup: the nginx CSP (`docker/nginx.conf`) does not allow inline styles or scripts.
