# INK/PXL — Manga Brutalism UI

Sitio de lectura de manga y cómic construido con Astro 7, Vue 3 y Tailwind CSS 4. Usa SSR sobre Node, autenticación con Clerk e islas Vue para el catálogo y el visor.

## Requisitos

- Node.js 26.3 o superior (LTS Lithium; `.nvmrc` fija 26.13.1, usar `fnm use`)
- npm
- claves de Clerk para las rutas de autenticación

## Inicio rápido

```bash
npm install
npm run dev
```

El servidor local escucha en `http://localhost:4321`.

Por instrucciones del proyecto, cuando un agente inicie el servidor debe usar el modo background de Astro:

```bash
npx astro dev --background
npx astro dev status
npx astro dev logs
npx astro dev stop
```

## Scripts

| Script                 | Acción                                      |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Inicia Astro en desarrollo.                 |
| `npm run build`        | Genera el servidor Node standalone.         |
| `npm run preview`      | Ejecuta una vista previa del build.         |
| `npm run check`        | Valida TypeScript, Astro y Vue.             |
| `npm run lint`         | Ejecuta ESLint sobre TS, Astro y Vue.       |
| `npm run test`         | Ejecuta las pruebas con Vitest.             |
| `npm run format`       | Formatea el repositorio con Prettier.       |
| `npm run format:check` | Verifica el formato sin modificar archivos. |

## Variables de entorno

Copia `.env.example` a `.env`. Astro valida las variables `PUBLIC_*` en `astro.config.mjs`:

```dotenv
PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...

# fixture | api
PUBLIC_CATALOG_SOURCE=fixture
PUBLIC_API_BASE_URL=/api
PUBLIC_API_TIMEOUT_MS=10000
```

La fuente `fixture` es el valor predeterminado. `api` activa el servicio Axios contra el contrato descrito en [docs/architecture.md](./docs/architecture.md).

## Arquitectura

```text
src/
├─ components/ui/       Kit genérico: navigators/, texts/, effects/
├─ features/            Dominio por feature: catalog/, viewer/, detail/, home/, auth/, chat/
│  └─ <feature>/        components/, composables/, lib/
├─ composables/
│  ├─ services/         account/, catalog/, chat/, marketing/, shared/
│  └─ shared/           Comportamientos Vue reutilizables (useFocusTrap)
├─ config/              domain/, ui/ e index.config.ts como fachada
├─ data/
│  ├─ catalog/          Fixtures de mangas, capítulos y géneros
│  └─ marketing/        Contenido estático de presentación
├─ layouts/             BaseLayout y AuthLayout
├─ pages/               Rutas Astro SSR
├─ styles/              Tokens y estilos globales
├─ types/               Tipos compartidos de UI
└─ middleware.ts        Protección de rutas con Clerk
```

Principios principales:

- `src/config/index.config.ts` es la fachada pública de constantes.
- Las páginas y componentes no importan fixtures directamente.
- Los servicios son factorías funcionales, no clases ni repositories.
- Los fallos externos esperables usan `ServiceResult<T>`.
- Los tokens se resuelven por operación y nunca se guardan en defaults globales de Axios.
- Astro renderiza por servidor de forma predeterminada; solo las rutas inmutables se prerenderizan.
- La lógica reactiva vive en `features/<feature>/composables/`; los servicios, en `composables/services/`.

La explicación completa está en [docs/architecture.md](./docs/architecture.md). El plan y diagnóstico del refactor están en [docs/plans/2026-08-03-codebase-architecture-refactor.md](./docs/plans/2026-08-03-codebase-architecture-refactor.md).

## Rutas principales

| Ruta                                      | Renderizado    | Descripción                       |
| ----------------------------------------- | -------------- | --------------------------------- |
| `/`                                       | SSR            | Landing y títulos destacados.     |
| `/catalogo`                               | SSR + isla Vue | Búsqueda, filtros y ordenamiento. |
| `/titulo/[slug]`                          | SSR            | Detalle y capítulos del título.   |
| `/titulo/[slug]/[chapter]`                | SSR + isla Vue | Visor de lectura.                 |
| `/og/[slug].svg`                          | Endpoint SSR   | Open Graph dinámico.              |
| `/login`, `/registro`, `/recuperar-clave` | SSR            | Flujos Clerk.                     |
| `/cuenta`                                 | SSR protegido  | Perfil del lector.                |
| `/404`                                    | Prerender      | Página de recurso no encontrado.  |

## Stack

- Astro 7 con `@astrojs/node`
- Vue 3
- Tailwind CSS 4
- Clerk
- Axios
- Centrifugo 6 + Redis 7 (chat en tiempo real, self-hosted)
- TypeScript 6 estricto
- ESLint 10 con plugins de Astro y Vue
- Prettier
- Vitest 5 + MSW 3

## Chat en tiempo real

El visor monta una isla `ChatDock` junto a `MangaViewer`. La sala es **una por
manga** (`manga:<slug>`): el contador de lectores siempre se ve, y la
conversación solo se habilita cuando hay al menos dos personas.

Centrifugo corre en Docker junto a Redis (historial persistente con TTL de 72h):

```bash
docker compose up -d
```

| Pieza | Rol |
| --- | --- |
| `docker-compose.yml` | Stack completo: `web` + Centrifugo + Redis |
| `Dockerfile` | Imagen multi-stage del sitio (Astro SSR standalone) |
| `centrifugo/config.json` | Namespace `manga`: presencia, join/leave, historial 72h |
| `src/features/chat/` | Isla Vue, composable del canal y lógica pura |
| `src/pages/api/chat/token.ts` | Emite el JWT de conexión (HS256) desde Clerk |

Sin `PUBLIC_CENTRIFUGO_URL` el chat queda apagado y el sitio funciona igual.

## Despliegue con Docker

```bash
cp .env.example .env          # completar Clerk y los dos secretos del chat
docker compose up -d --build  # construye la imagen del sitio y levanta todo
```

### Redes

El stack está partido en dos redes para que cada servicio vea solo lo suyo:

| Red | Quiénes | Salida |
| --- | --- | --- |
| `edge` | `web`, `centrifugo` | bridge normal; publica puertos al host |
| `internal` | `centrifugo`, `redis` | `internal: true`, sin ruta a Internet |

Consecuencias verificadas:

- `web` **no resuelve** `redis`: no comparte red, así que ni siquiera hay DNS.
- `redis` **no publica puertos**: no es alcanzable desde el host ni desde fuera.
- El navegador llega a `web` y a `centrifugo` por `edge`; Centrifugo llega a
  Redis por `internal`.

`web` no está en `internal` a propósito: no necesita Redis y sumarle la red
ampliaría su superficie sin beneficio.

### Build args vs. runtime

`PUBLIC_CENTRIFUGO_URL` es **pública y se compila dentro del bundle** (Vite la
reemplaza en el JS del navegador). Por eso viaja como *build arg*:

```bash
# Cambiar la URL del chat exige reconstruir, no solo reiniciar.
docker compose build web && docker compose up -d web
```

Los secretos (`CLERK_SECRET_KEY`, `CENTRIFUGO_TOKEN_SECRET`, `CENTRIFUGO_API_KEY`)
entran como variables de **runtime** y no quedan en ninguna capa de la imagen.

### Dokploy con dos dominios

El despliegue previsto usa dos hostnames: el sitio y un subdominio para el
WebSocket.

| Servicio | Dominio | Puerto interno | Protocolo |
| --- | --- | --- | --- |
| `web` | `sitio.com` (+ `www.sitio.com`) | `4321` | HTTP |
| `centrifugo` | `rt.sitio.com` | `8000` | WebSocket (WSS) |

En Dokploy, cada servicio es una app Compose; Traefik enruta cada dominio al
puerto interno correspondiente y termina TLS. Como el navegador debe abrir
`wss://` directo contra Centrifugo, ese servicio necesita su propio dominio
público: no se proxea a través de `web`.

Variables por entorno:

```dotenv
# Sitio: dominio público del WebSocket (subdominio), siempre wss://
PUBLIC_CENTRIFUGO_URL=wss://rt.sitio.com/connection/websocket

# Centrifugo: el Origin es el del SITIO que abre la página, no el subdominio.
# Incluir las variantes que realmente sirvan el sitio.
CENTRIFUGO_ALLOWED_ORIGINS=https://sitio.com https://www.sitio.com
```

> **La trampa del subdominio.** `client.allowed_origins` valida el `Origin` del
> handshake, que es el de la página que abre el WebSocket. Poner
> `https://rt.sitio.com` ahí **rompe el chat con 403**: verificado contra el
> servidor. Lo correcto es listar el dominio del sitio. Con `www` y apex son
> dos entradas, separadas por espacios.

Al cambiar `PUBLIC_CENTRIFUGO_URL` hay que reconstruir `web` (build arg); al
cambiar `CENTRIFUGO_ALLOWED_ORIGINS` alcanza con recrear `centrifugo`.

## SEO y dominio

El sitio tiene **un único valor** que decide todas las URLs absolutas:
`PUBLIC_SITE_URL`. De él derivan canonical, `og:url`, `og:image`, JSON-LD,
`sitemap.xml` y el `Sitemap:` de `robots.txt`.

### Mientras el dominio no exista

`src/config/ui/site.config.ts` trae `https://inkpxl.local`, que es un
placeholder. `src/features/seo/lib/site-origin.ts` lo detecta (junto con
`localhost`, `*.example`, etc.) y el sitio **se apaga para SEO**:

| Señal | Sin dominio | Con dominio |
| --- | --- | --- |
| `<meta robots>` | `noindex, nofollow` | ausente (indexable) |
| `<link rel="canonical">` | ausente | absoluto |
| `og:url` / `og:image` | ausentes | absolutos |
| JSON-LD | omitido | `WebSite` + `Organization` + por página |
| `robots.txt` | `Disallow: /` | `Allow: /` + reglas privadas |
| `sitemap.xml` | 404 | urlset o índice |

Esto evita lo peor que puede pasar antes de tener dominio: que Google indexe
hosts falsos y compita con el dominio real cuando exista.

### Al comprar el dominio

Una sola variable y reconstruir (es build-time, como el resto de `PUBLIC_*`):

```dotenv
PUBLIC_SITE_URL=https://tu-dominio.com
```

```bash
docker compose build web && docker compose up -d web
```

Reglas que ya están alineadas y conviene no romper:

- `trailingSlash: 'never'` — `ROUTES` no lleva barra final y Astro redirige
  `/catalogo/` a `/catalogo`, así que cada página tiene una sola URL.
- `buildCanonical` quita la barra para coincidir con lo que se sirve.
- Las páginas privadas (`/cuenta`, `/login`, `/registro`, `/recuperar-clave`)
  siguen en `noindex` y bloqueadas en `robots.txt` con o sin dominio.
- `/404` y `/readlist` son `noindex` siempre.

## Validación

Antes de abrir un PR:

```bash
npm run format:check
npm run lint
npm run check
npm run test
npm run build
```

## Licencia

El sistema de diseño y el código del prototipo se distribuyen bajo CC0. Los títulos, autores y datos editoriales usados como demostración pertenecen a sus respectivos titulares.
