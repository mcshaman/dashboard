# Development

## Setup

Node.js 20+ is needed only for the tests; Docker only for building the image. There is nothing to
install: `npm test` uses Node built-ins.

## Run locally

- `npm start` serves `public/` on <http://localhost:8080> (uses `npx http-server` with caching off).
  Any static file server works.
- To try a default layout, copy `layout.example.json` to `public/layout.json`, clear the site's
  localStorage (or press Reset in edit mode) and reload. Don't commit `public/layout.json`: it would
  become everyone's default.
- Image: `docker build -t dashboard . && docker run --rm -p 8080:8080 dashboard`.

## CI and releases

`.github/workflows/ci.yml` runs on pushes to `main`, `v*` tags and pull requests:

1. `test` runs `npm test`.
2. `image` builds `linux/amd64`, `linux/arm64` and `linux/arm/v7` with Buildx and pushes to
   `ghcr.io/mcshaman/dashboard` (not for pull requests). Tags: `latest` on `main`, `sha-<short>`,
   and `X.Y.Z` / `X.Y` for `vX.Y.Z` tags.

Release process: see [git-workflow.md](git-workflow.md#branches-and-releases).

## Deployment

See the README for `docker run`, `compose.yaml` and mounting a `layout.json`. The container runs as
a non-root user on port 8080 and has a `/healthz` endpoint.
