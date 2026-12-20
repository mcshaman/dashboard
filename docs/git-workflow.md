# Git workflow

## Commit by concept

Each commit holds one concept: a feature, a fix, a refactor, a docs change. Code, tests and docs for
that concept go in the same commit; unrelated changes go in separate ones. When a task covers several
concepts, commit them one at a time, in an order where every commit works on its own.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.

- Types used here: `feat`, `fix`, `refactor`, `test`, `docs`, `build` (Dockerfile, nginx), `ci`
  (workflows), `chore`.
- Optional scopes: `layout` (`public/js/layout.js`), `ui` (panes, dividers, controls), `store`.
- Summary in the imperative, lower case, no full stop, under ~70 characters.
- Add a body when the why isn't obvious from the summary: wrap at ~72 characters.

Examples from this repo: `feat(layout): split-tree layout model with tests`,
`build: Docker image served by unprivileged nginx`.

## Branches and releases

- `main` is always releasable: every push to it publishes `ghcr.io/mcshaman/dashboard:latest`.
- For anything larger than a small change, work on a branch (`feat/…`, `fix/…`) and open a pull
  request; CI runs the tests and builds the image without pushing it.
- Release by tagging `main` with a semver tag (`git tag v1.2.0 && git push origin v1.2.0`), which
  publishes `:1.2.0` and `:1.2`. Bump `version` in `package.json` in the same commit as the tag.
