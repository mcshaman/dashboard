# dashboard

A minimal, self-hosted web page that shows several websites on one screen in resizable split panes,
for a kiosk display. TypeScript in `src/` compiled by `tsc` to plain ES modules (no framework, no
bundler, no runtime dependencies), with `public/` HTML/CSS, served by nginx in a Docker image
published to Docker Hub (`mcshaman/dashboard`) by GitHub Actions.

## Quality Gates

Before reporting a change complete:

1. `npm run typecheck` and `npm test` pass.
2. UI changes: run the app (`npm start`) and check the change in a browser, in edit and view mode
	(checklist in [testing.md](docs/testing.md#checking-the-ui)).
3. `Dockerfile` / `docker/nginx.conf` changes: build and run the image and check the page and
	`/healthz`.

## Domain Concepts

- **Pane** — a leaf of the layout tree showing one site in an iframe (`src/pane.ts`).
- **Split** — a tree node dividing its space between two children, `dir` `row` (side by side) or
	`column` (stacked), sized by `ratio` (`src/layout.ts`).
- **Edit mode / view mode** — `body.editing` shows toolbars and dividers; view mode shows only the
	sites, a fading corner toggle and a fading maximise button per pane.

## Conventions

- No bundler, framework or runtime dependency; `tsc` is the only build tool.
- Strict TypeScript with erasable syntax only (no enums, namespaces or parameter properties), so
	Node can run the sources; import local modules with the `.ts` extension.
- Keep `src/layout.ts` pure (no DOM, no mutation) and covered by tests in `test/`.
- Never reparent a pane's element: moving an iframe reloads it.
- Treat every layout and URL as untrusted: go through `parseLayout()` and `normaliseUrl()`.
- Leave changes uncommitted for review; commit or push only when the maintainer approves.
- Commit by concept, with Conventional Commit messages ([git-workflow.md](docs/git-workflow.md)).
- Smallest correct diff; the UI must stay minimal and out of the way.

## Documentation

When a change makes `README.md` or anything in `docs/` inaccurate, update it in the same commit. At
the end of a task, say whether docs were checked and what changed.

## Non-negotiables

- Never allow non-`http(s)` URLs into an iframe or user data into `innerHTML`: the page runs with
	access to its own origin's storage.
- Never loosen the CSP in `docker/nginx.conf` beyond `frame-src` without saying why.

## Deeper Guidelines (read when relevant)

- Writing or changing code, CSS or UI — [coding-conventions.md](docs/coding-conventions.md)
- Writing tests or checking the UI and image — [testing.md](docs/testing.md)
- Finding files, the layout tree, rendering, persistence — [architecture.md](docs/architecture.md)
- Running locally, CI, releases, deployment — [development.md](docs/development.md)
- Committing, branching, tagging releases — [git-workflow.md](docs/git-workflow.md)
