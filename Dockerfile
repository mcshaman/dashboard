# Compile TypeScript once, on the build machine's own architecture.
FROM --platform=$BUILDPLATFORM node:lts-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src/ src/
COPY public/ public/
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine

LABEL org.opencontainers.image.title="dashboard" \
	org.opencontainers.image.description="Minimal self-hosted split-screen dashboard that shows several websites in one window." \
	org.opencontainers.image.source="https://github.com/mcshaman/dashboard" \
	org.opencontainers.image.licenses="MIT"

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
