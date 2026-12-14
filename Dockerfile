# =============================================================================
# INK/PXL — imagen del sitio (Astro SSR sobre Node standalone)
#
# Multi-stage: el build necesita devDependencies y el código fuente; la imagen
# final solo lleva `dist/` y las dependencias de producción.
#
# El chat inyecta PUBLIC_CENTRIFUGO_URL en BUILD TIME (es una env pública que
# Vite reemplaza en el bundle del cliente). Por eso llega como build arg y no
# como variable de runtime: cambiarla exige reconstruir la imagen.
# =============================================================================

ARG NODE_VERSION=26-alpine

# ---------- deps: solo para instalar módulos (cacheable) ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# `npm ci` respeta el lockfile y no modifica package.json.
RUN npm ci --include=dev

# ---------- build: compila Astro a dist/ ----------
FROM node:${NODE_VERSION} AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Público por definición: termina compilado dentro del JS del navegador.
ARG PUBLIC_CENTRIFUGO_URL=""
ARG PUBLIC_CATALOG_SOURCE=fixture
ARG PUBLIC_API_BASE_URL=/api
ARG PUBLIC_SITE_URL=
ENV PUBLIC_CENTRIFUGO_URL=$PUBLIC_CENTRIFUGO_URL \
    PUBLIC_CATALOG_SOURCE=$PUBLIC_CATALOG_SOURCE \
    PUBLIC_API_BASE_URL=$PUBLIC_API_BASE_URL \
    PUBLIC_SITE_URL=$PUBLIC_SITE_URL \
    NODE_ENV=production
RUN npm run build

# ---------- prod-deps: dependencias sin dev, para la imagen final ----------
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------- runtime ----------
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app

# El adapter standalone sirve por HOST/PORT; 4321 mantiene paridad con dev.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

# Volumen de SQLite: el usuario sin privilegios debe poder crear la base.
RUN mkdir -p /app/data && chown node:node /app/data

# La imagen oficial `node` ya trae un usuario `node` sin privilegios.
USER node

EXPOSE 4321

# `entry.mjs` es el handler standalone que genera @astrojs/node.
CMD ["node", "./dist/server/entry.mjs"]
