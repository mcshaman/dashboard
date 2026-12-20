# Git workflow

## Review before commit

The maintainer reviews every change before it is committed.

- Make the change and run the quality gates, then stop: leave it uncommitted and summarise what
	changed (files, `git diff --stat`, test results) for review.
- Commit only when the maintainer asks or approves, and only what they approved.
- Never push without explicit approval. A push to `main` publishes
	`mcshaman/dashboard:latest` to Docker Hub, and a `v*` tag publishes a release.
- Approval covers the change that was reviewed, not later ones: ask again for the next change.

## Commit by concept

Each commit holds one concept: a feature, a fix, a refactor, a docs change. Code, tests and docs for
that concept go in the same commit; unrelated changes go in separate ones. When a task covers several
concepts, commit them one at a time, in an order where every commit works on its own.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.

- Types used here: `feat`, `fix`, `refactor`, `test`, `docs`, `build` (Dockerfile, nginx), `ci`
	(workflows), `chore`.
- Optional scopes: `layout` (`src/layout.ts`), `ui` (panes, dividers, controls), `store`.
- Summary in the imperative, lower case, no full stop, under ~70 characters.
- Add a body when the why isn't obvious from the summary: wrap at ~72 characters.

Examples from this repo: `feat(layout): split-tree layout model with tests`,
`build: Docker image served by unprivileged nginx`.

## Branches and releases

- `main` is always releasable: every push to it publishes `mcshaman/dashboard:latest`.
- For anything larger than a small change, work on a branch (`feat/…`, `fix/…`) and open a pull
	request; CI runs the tests and builds the image without pushing it.
- Release by tagging `main` with a semver tag (`git tag v1.2.0 && git push origin v1.2.0`), which
	publishes `:1.2.0` and `:1.2`. Bump `version` in `package.json` in the same commit as the tag.
