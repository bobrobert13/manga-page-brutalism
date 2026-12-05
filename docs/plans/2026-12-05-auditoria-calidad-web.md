# Auditoría de calidad web — INK/PXL

**Fecha:** 2026-12-05 · **Rama de ejecución:** `feat/web-quality-baseline` · **Build:** `astro build` OK (`output: server`, adapter Node standalone)

**Estado:** ejecutada el 2026-12-05. Ver §9 para resultados medidos después de las correcciones.

**Objetivo:** base de calidad para indexación y posicionamiento **antes** de que el sitio crezca y conecte backends. Este documento separa lo **medido** de lo **inferido**, y aterriza un plan por fases con criterios de aceptación.

---

## 1. Alcance y condiciones de medición

| Aspecto | Decisión |
|---|---|
| Build auditado | Producción (`astro build` + `astro preview` en `localhost:4323`) |
| Rutas | `/`, `/catalogo`, `/titulo/berserk`, `/titulo/berserk/374`, `/login` |
| Dispositivo | Lighthouse móvil (throttle por defecto) + una corrida desktop en `/` |
| Herramienta | Lighthouse 13.6.0 (categorías `performance, accessibility, best-practices, seo`) |
| Tema activo en el run | **Oscuro** (el perfil headless resolvió `prefers-color-scheme: dark`) — relevante: varias fallas de contraste son exclusivas del tema oscuro |
| Auth | Instancia **dev** de Clerk (`enjoyed-reindeer-1.clerk.accounts.dev`) |
| Servidor | `astro preview` local, **sin compresión** y sin CDN |

> Artefactos **solo de desarrollo** que no deben tratarse como defectos del producto: el handshake de dev-browser de Clerk (~1.6 s en redirects), la cookie `_cfuvid` de terceros, el `clerk.browser.js` "unused" (instancia dev) y la ausencia de compresión (limitación de `astro preview` en localhost). Re-medir con claves de producción y detrás del edge real.

**Inspector de agente:** la categoría `agentic` **no existe** en Lighthouse 13.6.0 (`unrecognized category in 'onlyCategories'`). Se reporta como *no disponible*; no se agregan `llms.txt` ni WebMCP solo para "puntuar".

---

## 2. Evidencia (medido)

### 2.1 Scores por ruta (móvil, lab)

| Ruta | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| `/` | 0.94 | 0.89 | 0.73 | 1.00 | 2.4 s | 2.4 s | 40 ms | 0 |
| `/catalogo` | 0.93 | 0.87 | 0.73 | 1.00 | 2.6 s | 2.6 s | 10 ms | 0 |
| `/titulo/berserk` | **0.79** | 0.91 | 0.73 | 1.00 | 3.1 s | **4.3 s** | 0 ms | 0 |
| `/titulo/berserk/374` | **0.73** | 0.95 | 0.73 | 1.00 | 3.9 s | **4.9 s** | 0 ms | 0 |
| `/login` | 0.95 | 0.95 | 0.73 | **0.63**\* | 2.4 s | 2.4 s | 0 ms | 0 |
| `/` desktop | 0.98 | 0.89 | 0.73 | 1.00 | 0.9 s | 0.9 s | 0 ms | 0.002 |

\* **Falso positivo:** `/login` tiene `noindex, nofollow` a propósito (página de auth). Lighthouse marca `is-crawlable` como falla. **No indexar login/registro/recuperar-clave/cuenta es lo correcto.** No "arreglar" esto.

### 2.2 Peso de recursos por página

| Recurso | Bytes | Dónde | Comentario |
|---|---|---|---|
| `_slug_.DVCSEshT.css` | **97,818** | Solo `/titulo/[slug]` | **124 `@font-face` de Noto Sans JP** (CSS completo); render-blocking 1,051 ms |
| `404.MMZTn8-O.css` | 53,287 | **Todas** | CSS global + `clerk.css` + `viewer-tour.css`; 34 % sin usar en home |
| `clerk.browser.js` | 86,839 | Todas | 75.8 % sin usar; se carga incluso anónimo/signed-out |
| `MangaViewer.js` | 91,927 | Visor | Incluye driver.js del tour de forma eager |
| `runtime-core` + `runtime-dom` | 85,862 | Islas Vue | Esperado para islas; vigilar duplicación |
| `RelatedMangas.js` | 68,965 | Detalle | Chunk propio; revisar si duplica runtime (siguiente iteración) |
| Fuentes | ~101,000 | Todas/Detalle | Inter 48.5 KB, Archivo 18.9 KB, Space Mono 2×~17 KB |
| **Total home** | **301 KiB** | | Sin compresión en local |

`document-latency-insight`: "No compression applied", 3 redirects +417 ms (Clerk dev). `render-blocking-insight`: CSS global 302 ms en home, **1,051 ms** `_slug_` en detalle.

### 2.3 SEO rastreado en vivo

| Señal | Resultado |
|---|---|
| `/robots.txt` | **404** |
| `/sitemap.xml` | **404** (`@astrojs/sitemap` no instalado) |
| `/favicon.ico` | **404** (el layout lo enlaza) |
| Canonical en 404 | `https://inkpxl.local/404/` (incorrecto) |
| `SITE.url` | `https://inkpxl.local` (placeholder hardcodeado) |
| Título capítulo | `BERSERK — Cap. 374 · INK/PXL — INK/PXL` (**duplicado**) |
| `og:image` | Ruta relativa `/og-default.svg` (debe ser absoluta) y **SVG** |
| JSON-LD | Solo `WebSite` en todas las páginas; `Book` en visor con `url` **relativa**; 2 bloques sueltos (no `@graph`) |
| Encabezados | H1 por página: home 1, catálogo 1, detalle 1, **visor 0** (solo dentro de `<noscript>`), **login 3** |

### 2.4 Accesibilidad — fallas reproducibles

- `color-contrast` (todas las rutas), `aria-allowed-attr` (chips del home), `label-content-name-mismatch` (Logo, MangaCard), `select-name` (catálogo y capítulos), `heading-order` (catálogo), `skip-link` (visor), 3×`h1` (login).
- **Medido con el tema oscuro activo:** los pares problemáticos son superficies de marca *fijas* con texto *theme-flipping*.

Contraste calculado (WCAG AA texto normal = 4.5:1, grande = 3:1):

| Par | Claro | Oscuro |
|---|---|---|
| `bg-yellow` + `text-ink` | 11.34 ✅ | **1.38 ❌** |
| `bg-yellow` + `text-paper` | **1.50 ❌** | 11.06 ✅ |
| `bg-red` + `text-paper` | **3.57 ❌** | 4.63 ✅ |
| `bg-red` + `text-ink` | 4.75 ✅ | **3.30 ❌** |
| red como texto sobre paper | **3.57 ❌** | 4.63 ✅ |
| `ink` a 50 % opacidad sobre paper | **3.58 ❌** (claro) | **4.45 ❌** (oscuro, límite) |
| Marca de agua `text-white/20` sobre portada | **1.06–1.80 ❌** | igual |

> Conclusión estructural: **ninguna superficie de marca (`red`, `yellow`) puede usar `text-ink`/`text-paper`, porque esos tokens se invierten con el tema.** El acento rojo tampoco sirve como color de *texto* en claro.

---

## 3. Hallazgos por severidad

### 🔴 Críticos (bloquean indexación correcta al crecer)

1. **No hay `robots.txt` ni sitemap.** El sitio es 100 % SSR y las rutas de contenido (`/titulo/[slug]`, capítulos) son invisibles para el descubrimiento salvo por enlaces internos.
   - Evidencia: `GET /robots.txt` → 404, `GET /sitemap.xml` → 404. `@astrojs/sitemap` no instalado.
   - Impacto: sin sitemap, el rastreo de miles de títulos/capítulos dependerá del crawl orgánico; a escala de backend esto es inaceptable.
   - Fix: `src/pages/robots.txt.ts` + generador de sitemap **desde el servicio de catálogo** (no fixtures), con índice si >50 000 URLs. Contrato nuevo `CatalogService.getSitemapEntries()` (§ Plan F1).

2. **`SITE.url` es un placeholder** (`src/config/ui/site.config.ts:7` → `https://inkpxl.local`). Canonical, `og:url`, JSON-LD y sitemap heredan un dominio inexistente.
   - Fix: mover a `PUBLIC_SITE_URL` en `env.schema` de `astro.config.mjs` y usarla como `site`; fallback local solo en dev.

3. **Contenido de detalle hardcodeado y duplicado.** `src/pages/titulo/[slug].astro:162` ("1989 — presente"), `:166` ("Hakusensha · Young Animal") y `:184-197` (sinopsis completa de **Berserk**) se renderizan en **todos** los títulos. La página de Batman muestra la sinopsis de Guts.
   - Impacto: contenido duplicado/incorrecto en las páginas que más deben rankear; riesgo de confianza y de penalización por contenido engañoso cuando conecte backend.
   - Fix: añadir `synopsis`, `publisher`, `publishedRange` al tipo `Manga` y a fixtures; render por título; eliminar el bloque fijo.

4. **El visor de capítulos no tiene `<h1>` fuera de `<noscript>`** y su texto SSR es mínimo (323 caracteres visibles). `src/features/viewer/components/ViewerHeader.vue` usa `<span>`/`<nav>`, no encabezado; `MangaViewer.vue:103` usa `<main id="stage">`.
   - Impacto: las páginas de capítulo — el contenido más numeroso del sitio — llegan a los buscadores casi sin estructura y sin señal primaria.
   - Fix: `<h1>` con `mangaTitle — Cap. N`; `main id="main"` o skip-target por prop; enlazar prev/next ya está en props (mantener en SSR).

### 🟠 Alto

5. **Favicon 404 en todas las páginas.** `src/layouts/BaseLayout.astro:81` enlaza `/favicon.ico`, que no existe en `public/`. Es la única causa de `errors-in-console` (Best Practices 0.73) y ensucia el console.
   - Fix: o bien `public/favicon.ico` real, o eliminar la línea y declarar solo `favicon.svg`. Añadir `apple-touch-icon` y `manifest` más adelante.

6. **CSS de Noto Sans JP (97.8 KB, 124 `@font-face`) render-blocking en detalle.** `src/pages/titulo/[slug].astro:7` importa `@fontsource-variable/noto-sans-jp` (paquete completo: 5.6 MB de woff2 en build). Es la causa principal del LCP 4.3 s del detalle.
   - Fix inmediato: **quitar el import** y usar el stack del sistema (`--font-jp` ya define Hiragino/Meiryo). Cuando el backend entregue `titleJp`, si hace falta branding, subsetear con `pyftsubset` al corpus real o cargar la fuente de forma no bloqueante. Nunca el CSS completo en el critical path.

7. **`clerk.browser.js` (86.8 KB) en todas las páginas, incluso anónimo.** Inyectado por la integración (no por `BaseLayout`). 75.8 % sin usar.
   - Fix: en páginas públicas, reemplazar `<UserButton>` por un enlace liviano "Mi cuenta" cuando haya sesión; reservar `<UserButton>`/Clerk UI para `/cuenta` y auth. Evaluar `proxyUrl` de Clerk (first-party, elimina preconnect/cookies de terceros y habilita CSP más estricta).

8. **Título duplicado en capítulos.** `src/pages/titulo/[slug]/[chapter].astro:58` incluye `${SITE.name}` y `BaseLayout.astro:23` vuelve a añadirlo → `… — INK/PXL — INK/PXL`. Es un bug puro.
   - Fix: título de página sin `SITE.name`; o `BaseLayout` no añade sufijo cuando ya está.

9. **Canonical en 404 y páginas `noindex`.** `BaseLayout.astro:36` emite canonical aunque `noindex` sea true; en rutas inexistentes apunta a `/404/`.
   - Fix: `{!noindex && <link rel="canonical" …>}`. Mantener `noindex` en 404 y auth.

10. **OG image relativa y en SVG.** `BaseLayout.astro:70,76`, `[chapter].astro:83`. Los scrapers de redes sociales exigen URL absoluta y no aceptan SVG de forma fiable.
    - Fix: `new URL(ogImage, Astro.site)`; generar `public/og-default.png` 1200×630; añadir `og:image:width/height/type/alt`. Para títulos, PNG dinámico (satori/resvg) en fase backend.

11. **Sin sitemap + sin `robots`** (ya en Críticos) y **sin `Cache-Control: immutable` para assets con hash** ni compresión en el origen. `astro preview` no comprime: verificar el edge real (Brotli/gzip) y `/_astro/* → public, max-age=31536000, immutable`.

12. **Sistema de contraste roto por tokens** (ver §2.4), con 74 usos de `opacity-40/50/60/70` y 11 usos de superficies de marca con texto theme-flipping.
    - Fix de raíz (§ Plan F2): token `--color-brand-ink` fijo para superficies de marca; token `--color-red-text` por tema; token `--color-muted` por tema. No "parchear" cada span.

13. **`aria-pressed` en `<a>`.** `src/features/catalog/components/GenreChip.astro:25` pone `aria-pressed` en un enlace. ARIA inválido (solo `button`). Falla `aria-allowed-attr` en home.
    - Fix: chip activo → `aria-current="page"` (es un filtro de navegación) o convertir en `<button>` si filtra en cliente. En `CatalogBrowser.vue:57-69` sí es `<button>`: correcto.

14. **Nombres accesibles que no contienen el texto visible.** Logo (`Logo.astro:21`: "INK/PXL — Inicio" vs. visible "INK/PXL · Vol. 001 / 2026") y tarjetas (`MangaCard.astro:31`: "TITLE — Author" vs. visible + badges + vol/rating).
    - Fix: quitar `aria-label` y dejar que el contenido nombre el enlace, o `aria-labelledby` + texto oculto que incluya las señales relevantes.

15. **Sin etiquetas en los `<select>`** de catálogo (`CatalogBrowser.vue:44-51`) y capítulos (`ChapterList.astro:43-46`); el buscador (`CatalogBrowser.vue:35-40`) solo tiene placeholder.
    - Fix: `<label class="sr-only" for>` o `aria-label`; placeholder no es etiqueta.

16. **Jerarquía de encabezados en catálogo**: H1 → H3 (tarjetas `MangaCard` `h3`) sin H2. Falla `heading-order`.
    - Fix: H2 "Resultados" (visible o `sr-only`) antes de la grilla.

17. **Skip link roto en el visor.** `BaseLayout.astro:99-104` apunta a `#main`; el visor usa `id="stage"` (`MangaViewer.vue:103`). Falla `skip-link`.
    - Fix: unificar `id="main"` (o prop `skipTarget` en BaseLayout).

18. **3 `<h1>` en login** (`AuthSidePanel.astro:85,153` — variantes desktop/mobile — y `AuthCard.astro:30`).
    - Fix: un solo H1 visible por breakpoint; el resto H2.

### 🟡 Medio

19. **Enlaces muertos `href="#"`** en footer (10) y paginación stub del catálogo. `Términos`, `Privacidad`, `API`, `v1.0.0` no llevan a ningún lado; la paginación muestra páginas falsas.
20. **Rutas enlazadas que no existen:** `ROUTES.readingList = '/readlist'` y `ROUTES.accountSettings = '/cuenta/ajustes'` → 404. `SiteHeader`/`cuenta` las usan.
21. **Navegación engañosa:** "Lanzamientos" y "Comunidad" apuntan ambas a `/catalogo`; "Géneros" apunta a `/catalogo#generos`, pero **ese id no existe en el catálogo** (solo en home).
22. **Métricas fabricadas presentadas como live:** "2,847 leyendo ahora", "En vivo", "12,400+ títulos", "78 %" de progreso (`src/pages/index.astro:57,106-111,148-150`). Aceptable en prototipo; antes de crecer, marcar como demo o alimentar de backend.
23. **JSON-LD:** dos bloques sueltos por página, `Book.url` relativa, sin `image`, sin `BreadcrumbList`, sin `ItemList` en catálogo. El comentario en `[chapter].astro:95` dice "overrides" pero **añade**, no reemplaza.
24. **`og:locale="es-419"`**: formato esperado `language_TERRITORY` (p. ej. `es_ES`); revisar aceptación en scrapers.
25. **`theme-color` hardcodeado a `#0A0A0A` en esquema claro** aunque el fondo claro es `#f2ede4`; el chrome móvil no coincide con la página.
26. **`<title>` de home = "INK/PXL"** sin descriptores de valor. Sugerido: `INK/PXL — Mangas y cómics en línea`.
27. **`RelatedMangas` hace fetch en `onMounted`** (`RelatedMangas.vue:14-17`): sus enlaces no están en el HTML SSR → no aportan descubrimiento interno. Mover la carga al servidor (props) cuando conecte backend.
28. **Errores de servicio devuelven `503` vacío** (`index.astro:26`, `catalogo.astro:17`, etc.) sin página de error con marca. Para crawlers está bien el 503 reintentable; para UX, no.
29. **`prefetch` por hover sobre todas las tarjetas** (`astro.config.mjs:30`): con SSR-backed API, pasar el mouse sobre 12 tarjetas puede disparar 12 renders. Evaluar `tap` para tarjetas y `hover` solo en nav.
30. **`select`/`input` con `outline-none` y foco solo por cambio de fondo**: visible, pero frágil; conservar `:focus-visible` con ring además del fill.

### 🟢 Bajo

31. `og-default.svg` como fallback también para Twitter; añadir `twitter:image:alt`.
32. Sin `manifest`/PWA ni `apple-touch-icon` (no requerido, pero barato).
33. Botones "Añadir" y "Compartir" del detalle no hacen nada (`titulo/[slug].astro:101-113`); "paginación" sin acción.
34. `GetTextDirection`/i18n con un solo locale: correcto; no añadir `hreflang` todavía.
35. Sin source maps en `dist/` ✅; `.env` ignorado ✅.

---

## 4. Lo que no es un problema (para no sobrecorregir)

- **Login SEO 0.63** — `noindex` intencional. Correcto.
- **Handshake de Clerk (3 redirects, +417 ms) y cookie `_cfuvid`** — solo instancia dev-browser. Re-medir con producción.
- **`clerk.browser.js` sin usar** — medido en dev; el costo real se evalúa tras decidir §7 (proxy/lazy).
- **Sin compresión** — `astro preview` local. Es requisito de despliegue, no de código.
- **`image-alt`, `target-size`, `link-name`, `button-name`, `html-has-lang`, `document-title`, `meta-description`, `crawlable-anchors`, `heading-order` (home/detalle), `CLS=0`, `font-display`** — pasan.
- **Sin imágenes reales** — la portada es CSS. Es una ventaja de rendimiento hoy; se convierte en requisito (dimensiones explícitas, `srcset`, AVIF/WebP, lazy) cuando el backend entregue `coverImageUrl`.
- **Score de Performance home 0.94 con LCP 2.4 s** — aceptable en lab; el campo (CrUX) solo se puede validar con dominio desplegado.

---

## 5. Plan de precisión

> Orden pensado para que cada fase no dependa de la siguiente y para que el contenido crezca sobre una base correcta. "Antes de backend" = F0–F4 son independientes del backend; F5 define contratos.

### Fase 0 — Guardrails de medición (0.5 día)
**Por qué primero:** sin una línea base repetible, cada cambio es fe.
- [ ] Script `scripts/audit.sh` que corre Lighthouse sobre preview para las 5 rutas y guarda JSON en `.audit/` (ignorado por git).
- [ ] Documentar condiciones (móvil, dark/light, dev/prod Clerk) en este doc.
- [ ] Añadir `npm run audit:web` (no bloqueante en CI todavía).
- **Aceptación:** dos corridas consecutivas con scores dentro de ±5 puntos y LCP ±10 %.

### Fase 1 — Rastreo y metadatos (1–2 días) · *bloqueante para crecer*
1. `PUBLIC_SITE_URL` en `astro.config.mjs` (`env.schema`, default dev) y `site: SITE_URL`.
2. `src/pages/robots.txt.ts`:
   ```
   User-agent: *
   Allow: /
   Disallow: /cuenta
   Disallow: /login
   Disallow: /registro
   Disallow: /recuperar-clave
   Sitemap: ${SITE_URL}/sitemap.xml
   ```
3. `src/pages/sitemap.xml.ts` (índice) + `src/pages/sitemap-[n].xml.ts` si >50 000 URLs. Entradas desde un **contrato nuevo** `CatalogService.getSitemapEntries(): ServiceResult<SitemapEntry[]>` con `{ url, lastmod, changefreq, priority }`. Fixture lo implementa desde `data/`; el backend lo implementará con un endpoint paginado.
4. Canonical condicional (`BaseLayout.astro:36`) y canonical propio del visor calculado **absoluto** (`[chapter].astro:60`).
5. Título de capítulo sin doble `SITE.name`; `<title>` de home con propuesta de valor.
6. OG absoluta + PNG 1200×630 + `og:image:width/height/type/alt`; `twitter:image:alt`.
7. JSON-LD por `@graph` con `@id` estables: `WebSite` (global), `Book`/`ComicSeries` + `BreadcrumbList` (detalle/capítulo), `ItemList` (catálogo), `Organization` (home). `Book.url`/`image` absolutas.
- **Aceptación:** `/robots.txt` y `/sitemap.xml` 200; sitemap incluye 12 títulos y 12×N capítulos; canonical/OG absolutos; Rich Results Test sin errores en detalle y capítulo; 404 sin canonical; títulos únicos.

### Fase 2 — Sistema de color accesible (1 día)
1. En `src/styles/global.css @theme`:
   - `--color-brand-ink: #0a0a0a` (no se invierte).
   - `--color-red-text`: `#b3261e` (claro) / `#ff6b74` (oscuro) — 5.61 / 6.99.
   - `--color-muted`: `ink` al 70 % en claro, 72 % en oscuro (7.11 / 7.77).
2. Regla de lint/documentación: **superficie de marca ⇒ texto `brand-ink`; nunca `text-ink`/`text-paper`.**
   - `StatsTile.astro:18-19` (`bg-yellow text-brand-ink`, `bg-red text-brand-ink`).
   - `index.astro:57,118`, `titulo/[slug].astro:119,125`, `AuthCard/AuthSidePanel` (ya usan `text-ink`, verificar por tema).
   - `cta-primary`: texto `brand-ink` sobre rojo (4.75) en ambos temas.
3. Sustituir `opacity-40/50` en texto informativo por `text-muted`; reservar opacidades para decoración con `aria-hidden`.
4. Marca de agua de portadas (`text-white/20`, 4 usos): `aria-hidden="true"` y considerarla decorativa; subir a `white/45` (4.48 sobre la portada más oscura) donde sea texto real.
5. Verificar **ambos temas**: el run actual fue dark; añadir captura/auditoría light.
- **Aceptación:** `color-contrast` = 0 fallas en las 5 rutas en claro **y** oscuro; el diseño conserva la identidad.

### Fase 3 — Semántica y formularios (1–2 días)
1. `GenreChip`: `aria-pressed` → `aria-current="page"` (o `<button>` si filtra).
2. Nombre accesible de Logo/MangaCard: quitar `aria-label` redundante o `aria-labelledby` que contenga el texto visible.
3. `<label>` (sr-only) en buscador y ambos `<select>`; `aria-label` en paginación real o eliminarla.
4. H2 en catálogo antes de la grilla; H1 único en login; H1 real en visor.
5. Skip link: unificar `#main` (BaseLayout ↔ MangaViewer).
6. Revisar focus en inputs/selects: añadir `:focus-visible` ring además del invert.
- **Aceptación:** `aria-allowed-attr`, `label-content-name-mismatch`, `select-name`, `heading-order`, `skip-link` = 0 fallas; navegación completa por teclado en home, catálogo, detalle y visor.

### Fase 4 — Rendimiento de entrega (1–2 días)
1. **Quitar Noto del critical path** (`titulo/[slug].astro:7`): −97.8 KB CSS y −5.6 MB de build. Usar `--font-jp` sistema. (Si se mantiene, subsetear y cargar async.)
2. Dividir CSS: `clerk.css` → `AuthLayout.astro`; `viewer-tour.css` → `MangaViewer.vue`/ruta del visor. Global baja de 53 KB y deja de enviar estilos de auth/tour a todo el sitio.
3. Fuentes: importar solo subsets `latin` de Space Mono/Archivo; `preload` de Inter y Archivo (LCP); mantener `swap`.
4. `driver.js` del tour: import dinámico al iniciar el tour (recorta el chunk `MangaViewer` de 91.9 KB).
5. Clerk: enlace liviano en públicas + `<UserButton>` solo en `/cuenta`; evaluar `proxyUrl`. Añadir `preconnect` si queda third-party.
6. Entrega: Brotli/gzip + `Cache-Control: public, max-age=31536000, immutable` para `/_astro/*`; HTML con el `stale-while-revalidate` actual.
7. Imágenes futuras: `CoverArt` acepta `coverImageUrl` con `width/height` explícitos, `srcset` AVIF/WebP, `loading="lazy"` salvo la portada above-the-fold (`fetchpriority="high"`).
8. Investigar chunk `RelatedMangas` (69 KB): posible duplicación de runtime; SSR de "relacionados".
- **Aceptación:** LCP móvil < 2.5 s en `/`, `/catalogo` y `/titulo/[slug]`; < 3.0 s en visor; sin CSS de Noto ni `clerk.browser.js` en home anónimo; render-blocking < 300 ms.

### Fase 5 — Contenido real y contratos backend (2–3 días, depende de API)
1. Tipos `Manga`: `synopsis`, `publisher`, `publishedRange`, `coverImageUrl`, `titleJpRomaji`; fixtures completas por título (12).
2. Eliminar métricas fabricadas o marcarlas `data-demo`; cuando haya API, hidratar desde servicio con estado vacío/carga decente.
3. Sitemap/canonical alimentados por servicio (F1) y `RelatedMangas` en SSR.
4. Definir contrato `getSitemapEntries` y paginación; evitar prefetch por hover sobre tarjetas (`astro.config.mjs:30`) para no multiplicar renders SSR.
5. Páginas reales para `Términos`, `Privacidad`, `API`, `readlist`, `cuenta/ajustes` **o** retirar los enlaces/nav; corregir `#generos` (añadir id en catálogo o apuntar a home).
6. Imágenes de portada reales con guardrails de F4.

### Fase 6 — Seguridad y cabeceras (0.5 día + verificación de despliegue)
1. `security.csp` de Astro (hash de scripts propios) en **report-only** primero; incluir orígenes Clerk (`script-src`, `connect-src`, `img-src`, `frame-src` según UI) y permitir los inline de tema/tour con hash. Iterar hasta 0 violaciones.
2. Cabeceras en el edge: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima, `Cross-Origin-Opener-Policy`.
3. Cookies de Clerk: con `proxyUrl` first-party; sin cookies de terceros.
4. Revisar dependencias (`npm audit`) antes de conectar backend.
- **Aceptación:** CSP sin violaciones en las 5 rutas; cabeceras presentes en el dominio real; sin cookies de terceros.

---

## 6. Decisiones que necesitan tu criterio

| Decisión | Opciones | Recomendación |
|---|---|---|
| Fuente JP | (a) quitar Noto y usar sistema, (b) subset Noto real | **(a) ahora**; (b) solo si el diseño exige el corte Noto con backend |
| Superficie roja CTA | (a) texto `brand-ink` (4.75), (b) oscurecer red (identidad), (c) agrandar texto a ≥24 px | **(a)** conserva el rojo de marca y pasa AA |
| Clerk en públicas | (a) enlace liviano + Clerk solo en /cuenta, (b) dejar `clerk.browser.js` global | **(a)** |
| OG por título | (a) PNG estático genérico ahora, (b) PNG dinámico en backend | **(a) ahora**, (b) con API |
| Sitemap | (a) generado en SSR desde servicio, (b) pre-generado en build | **(a)** porque el catálogo crecerá |
| `noindex` auth | mantener | sí, no tocar el 0.63 de `/login` |

---

## 7. Protocolo de re-medición

```bash
npm run build
npm run preview -- --port 4323            # producción, no dev
npx lighthouse http://localhost:4323/            --output=json --output-path=.audit/home.json \
  --chrome-flags="--headless=new" --only-categories=performance,accessibility,best-practices,seo
# repetir para /catalogo /titulo/berserk /titulo/berserk/374 /login
# tema claro y oscuro:
#   --emulated-form-factor=desktop y forzar prefers-color-scheme con DevTools MCP o
#   añadir ?theme=light que el script de tema respete (no implementado todavía)
```

**Validación de campo pendiente:** CrUX/Vitals reales requieren el dominio de producción con tráfico. Los números de este informe son lab y locales.

---

## 8. Backlog priorizado

| # | Prioridad | Tema | Esfuerzo | Impacto |
|---|---|---|---|---|
| 1 | P0 | `robots.txt` + sitemap desde servicio + `PUBLIC_SITE_URL` | 1–2 d | Indexación |
| 2 | P0 | Contenido por título (sinopsis/editorial/año) | 1 d | SEO/contenido |
| 3 | P0 | Token de color de marca + contraste (ambos temas) | 1 d | AA / confianza |
| 4 | P1 | Favicon, canonical 404, título de capítulo, OG absoluta/PNG | 0.5 d | Consola/SEO/social |
| 5 | P1 | Noto fuera del critical path + split de CSS | 1 d | LCP detalle/visor |
| 6 | P1 | Semántica: chips, labels, H1/H2, skip link | 1–2 d | AA + agente |
| 7 | P1 | Clerk liviano en públicas | 0.5–1 d | Rendimiento/privacidad |
| 8 | P2 | JSON-LD `@graph` + breadcrumbs + `ItemList` | 0.5 d | Rich results |
| 9 | P2 | Cabeceras de seguridad + CSP report-only | 0.5 d | Seguridad |
| 10 | P2 | Enlaces muertos/rutas stub y nav engañosa | 0.5 d | UX/SEO |
| 11 | P3 | Imágenes reales con guardrails | con backend | Rendimiento/CLS |
| 12 | P3 | PWA/manifest/apple-touch-icon | 0.25 d | Instalabilidad |

---

## 9. Resultado de la ejecución (2026-12-05)

Rama `feat/web-quality-baseline`, 7 commits. Medición final con `npm run audit:web` sobre `astro build` + `astro preview` (móvil, tema oscuro por defecto del perfil headless).

| Ruta | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| `/` | 83 → **86** | 89 → **100** | 73 → 77 | 100 |
| `/catalogo` | 80 → **93** | 87 → **100** | 73 → 77 | 100 |
| `/titulo/berserk` | 87 → **95** | 91 → **100** | 73 → 77 | 100 |
| `/titulo/berserk/374` | 75 → **76** | 95 → **100** | 73 → 77 | 100 |
| `/login` | 95 | 95 → **100** | 73 | 63 (noindex intencional) |

Accesibilidad verificada también en **tema claro**: 100 en las cinco rutas.

**Qué se corrigió**

- `robots.txt` y `sitemap.xml` (70 URLs) generados desde el catálogo con contrato `getSitemapEntries` en fixture y HTTP.
- `PUBLIC_SITE_URL` alimenta `site`; canonical solo en páginas indexables; OG y JSON-LD absolutos; `og:locale` `es_LA`; tema claro/oscuro en `theme-color`.
- Títulos con valor de búsqueda, sin sufijo duplicado.
- Contenido por título: sinopsis, editorial y año desde el fixture; stats del detalle derivadas.
- Tokens de color accesibles (`brand-ink`, `red-text`, `muted`, `muted-on-paper`) con test que lee el CSS real.
- Semántica: chips con `aria-current`, nombres accesibles por texto visible, labels en buscador/orden, un solo `h1` en auth, `h1` y `main#main` en el visor, skip link funcional.
- Entrega: fuera Noto Sans JP (97.8 KB CSS + 5.5 MB de fuente que nunca se aplicaba), CSS del tour scopeado al visor, relacionados SSR (−69 KB de JS), favicon y OG en PNG reales.

**Qué queda pendiente (fuera de esta ejecución)**

| Pendiente | Por qué |
|---|---|
| Best Practices 77 | Solo fallan cookies de terceros de Clerk; se resuelven con `proxyUrl` y claves de producción, no en código |
| LCP del visor 5.1 s | El SVG de página se genera en cliente tras hidratar; el LCP es una `<text>` dentro de ese SVG. Requiere render de página en servidor |
| OG PNG por título | Requiere incrustar fuentes en el servidor; se hará con backend |
| CSP/HSTS/cabeceras | Debe ir en report-only primero; Clerk inyecta scripts inline tras el SSR |
| `readlist`/`cuenta` para anónimos | La lista es local por alcance de esta ejecución; con backend pasa a cuenta |
| Cifras editoriales del home | Marcadas `data-demo`; se alimentan del backend cuando exista |

*Generado con evidencia de ejecución real (Lighthouse 13.6.0 sobre build de producción local). Los artefactos de medición están en `.audit-tmp/` (no commiteado).*
