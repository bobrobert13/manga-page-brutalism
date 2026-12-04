# Arquitectura de aplicación

INK/PXL usa Astro con SSR por defecto, islas Vue para interacción y una capa ligera de servicios funcionales. La arquitectura evita clases y Repository pattern: cada contexto expone un objeto de funciones tipado.

## Flujo de datos

```text
Página Astro / composable Vue
            ↓
      servicio funcional
            ↓
 fixture local o cliente Axios
            ↓
 ServiceResult<T> + ServiceError
```

Las páginas y componentes no importan fixtures. `src/data` solo almacena datos estáticos; `src/composables/services` decide cómo obtenerlos.

## Carpetas principales

- `src/config`: constantes cohesionadas. `index.config.ts` es la fachada pública. `domain/` para reglas de negocio, `ui/` para comportamiento visual.
- `src/data/catalog`: fixtures del catálogo y capítulos.
- `src/data/marketing`: contenido estático de presentación.
- `src/components/ui`: kit genérico sin dominio — `navigators/`, `texts/`, `effects/`.
- `src/features/<feature>/`: componentes, composables y lib por dominio (`catalog/`, `viewer/`, `detail/`, `home/`, `auth/`).
- `src/composables/services/shared`: Axios, `ServiceResult` y normalización de errores.
- `src/composables/services/catalog`: contrato, endpoints y servicios fixture/API.
- `src/composables/services/account`: acceso server-only a Clerk y mapeo de perfil.
- `src/composables/shared`: comportamientos Vue reutilizables fuera de features (ej. `useFocusTrap`).

## Servicios

Un servicio es una factoría sin estado reactivo:

```ts
const service = useCatalogService({
  client: api,
  getToken: async () => tokenActual,
});

const result = await service.getBySlug('berserk', { signal });
if (!result.ok) {
  // La página decide status, mensaje o retry.
}
```

Reglas:

- resolver tokens en cada llamada;
- no modificar globalmente `api.defaults.headers`;
- no acceder a stores en el scope superior de un módulo;
- aceptar `AbortSignal` en operaciones externas;
- devolver `ServiceResult` para fallos esperables;
- no registrar y relanzar el mismo error en cada servicio;
- mantener DTOs fuera de componentes y mapearlos solo cuando difieran del modelo usado.

## Fuente del catálogo

La variable `PUBLIC_CATALOG_SOURCE` selecciona `fixture` o `api`. Ambas implementaciones cumplen `CatalogService`.

Variables disponibles:

```dotenv
PUBLIC_CATALOG_SOURCE=fixture
PUBLIC_API_BASE_URL=/api
PUBLIC_API_TIMEOUT_MS=10000
```

El contrato HTTP inicial espera:

- `GET /mangas`
- `GET /mangas/:slug`
- `GET /genres`
- `GET /mangas/:slug/chapters`
- `GET /mangas/:slug/chapters/:chapter/page-count`

La fuente por defecto sigue siendo `fixture` hasta que un backend implemente este contrato.

## SSR y autenticación

`output: 'server'` hace SSR por defecto. Solo rutas realmente inmutables declaran `prerender = true`.

Clerk se ejecuta desde middleware. Las páginas protegidas usan `Astro.locals.auth()` y `useAccountService(Astro)`. Los datos personalizados envían `Cache-Control: private, no-store`; el catálogo público declara su política de caché en `HTTP_CONFIG`.

## Visor

El lector (`/titulo/[slug]/[chapter]`) es una isla Vue (`MangaViewer`) con tres modos de lectura. `cascade` es la contraparte del scroll vertical continuo de la referencia y el `defaultMode`; `page` y `slider` conservan su gesto propio.

| Modo | Render | Gesto |
|---|---|---|
| `cascade` | columna vertical centrada (≤ `VIEWER_CONFIG.cascadeMaxWidthPx`) | scroll + hint inicial |
| `page` | una página con transición | swipe / click de mitades / pinch y doble tap zoom |
| `slider` | carrusel horizontal con snap | scroll horizontal |

El contador vive como badge sobre el stage (`.vp-stage__counter`); la navegación de capítulos queda en las flechas `‹ ›` del header (enlaces nativos según `prevChapterHref`/`nextChapterHref`). El chrome se auto-oculta solo en fullscreen tras `VIEWER_CONFIG.chromeIdleMs`. El onboarding incluye un tutorial de zonas táctiles (mitades de página, zoom, flechas de capítulo) además de los atajos.

Persistencia: `inkpxl-viewer-<storageKey>-mode` y `-page` en localStorage, más query `?page=` (bidireccional, ver `useViewerPersistence` y `useViewerUrlSync`). Regla: no agregar valores a `READING_MODE` sin migrar `parseStoredMode` y sus tests, o los modos persistidos se perderían en silencio.

La esencia de la referencia se concentra en `cascade`: columna centrada ≤ `cascadeMaxWidthPx`, páginas apiladas a ancho completo en móvil, contador sobre el stage, guía de scroll como hint inicial y auto-hide de chrome en fullscreen. Sin equivalente en la referencia (tabs de modo, auto-scroll, zoom, tema) se conserva el comportamiento propio.

Verificación manual del visor: 360/390px sin scroll horizontal, columna ≤ 880px a 1920px, fullscreen con auto-hide tras `chromeIdleMs`, y `?page=N` aterrizando en la página N.




## Validación

Antes de entregar cambios:

```bash
npm run format:check
npm run lint
npm run check
npm run test
npm run test:coverage
npm run build
```
