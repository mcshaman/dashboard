# Development

## Setup

Node.js 22.18+ (it runs TypeScript natively) and `npm ci` for the dev tools (`typescript`,
`@types/node`). Docker only for building the image.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc` over `src/` and `test/` with `tsconfig.json`, no output |
| `npm test` | `node --test test/*.test.ts` on the sources |
| `npm run build` | `tsc -p tsconfig.build.json` to `dist/js/`, then copies `public/` into `dist/` |
| `npm start` | build, then serve `dist/` |

## Run locally

- `npm start` builds and serves `dist/` on <http://localhost:8080> (uses `npx http-server` with
	caching off). Re-run it after changing `src/` or `public/`. `dist/` is ignored by git.
- To try a default layout, copy `layout.example.json` to `public/layout.json`, clear the site's
	localStorage (or press Reset in edit mode) and reload. Don't commit `public/layout.json`: it would
	become everyone's default.
- Image: `docker build -t dashboard . && docker run --rm -p 8080:8080 dashboard`.

## CI and releases

`.github/workflows/ci.yml` runs on pushes to `main`, `v*` tags and pull requests:

1. `test` runs `npm ci`, `npm run typecheck`, `npm test` and `npm run build`.
2. `image` builds `linux/amd64`, `linux/arm64` and `linux/arm/v7` with Buildx and pushes to
	Docker Hub as `mcshaman/dashboard` (not for pull requests). Tags: `latest` on `main`, `sha-<short>`,
	and `X.Y.Z` / `X.Y` for `vX.Y.Z` tags.
3. `release` runs only for `v*` tags, after `image`: it creates the GitHub release with `gh`, using
	the tagged commit's message and GitHub's generated change list as notes.

Publishing needs a repository secret `DOCKERHUB_PUSH_TOKEN`: a Docker Hub personal access token for
`mcshaman` with Read & Write scope (Docker Hub → Account settings → Personal access tokens, then
GitHub → Settings → Secrets and variables → Actions). Without it, pull request builds still work
but pushes to `main` fail at the login step.

`.github/workflows/dockerhub-description.yml` copies `README.md` and the GitHub repository
description to the Docker Hub page on each `v*` tag, or when run by hand from the Actions tab. It
uses a second secret, `DOCKERHUB_DESCRIPTION_TOKEN`: a token with Read, Write & Delete scope, which
Docker Hub requires for editing a description. Keep the README under 25,000 bytes (Docker Hub's
limit) and its links working from outside GitHub.

Release process: see [git-workflow.md](git-workflow.md#branches-and-releases).

## Docker image

The `Dockerfile` has two stages: `node:lts-alpine` runs `npm ci` and `npm run build` on the build
machine's own architecture, then `dist/` is copied into `nginx-unprivileged`. Only the files listed
in `.dockerignore` reach the build.

## Deployment

See the README for `docker run`, `compose.yaml` and mounting a `layout.json`. The container runs as
a non-root user on port 8080 and has a `/healthz` endpoint.
