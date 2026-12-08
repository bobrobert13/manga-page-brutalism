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
- `src/composables/services/account`: acceso server-only a Clerk, mapeo y edición del perfil.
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

### Edición del perfil

Nombre y nombre de usuario se guardan con la action `saveAccountProfile` (`src/actions/index.ts`). El formulario de `/cuenta` postea a la misma ruta y lee el resultado con `Astro.getActionResult()`, así el guardado funciona sin JavaScript; `AccountProfileForm.astro` solo pinta valores, errores por campo y el aviso.

El apellido no se pide: si llega desde Clerk (por ejemplo de un login con Google) se conserva y solo se usa para iniciales y nombre completo.

Cuando Clerk todavía no tiene nombre ni usuario, `defaultProfileValues()` los deriva de la parte local del correo (`guts.slayer@mail.com` → `Guts Slayer` / `gutsslayer`), así una cuenta recién creada no muestra campos vacíos. El primer envío del formulario persiste esas sugerencias.

La action resuelve la identidad desde la sesión, compara contra el perfil actual para no mandar lo que no cambió, valida con las reglas de Clerk y traduce sus códigos (`form_identifier_exists` → usuario en uso). Los límites, las sugerencias y el diff puro viven en `account-profile.ts`, cubiertos por tests sin red.

La foto se cambia desde la isla `AvatarUploader`: el input de archivo valida en el cliente con `useAvatarUpload`, y la action `updateAccountAvatar` repite la validación en el servidor antes de llamar a `updateUserProfileImage` de Clerk. No abre el modal de Clerk y funciona igual con cualquier método de login, porque Clerk guarda la imagen como recurso del usuario y no del proveedor.

La validación del archivo es una sola pieza compartida, `features/account/lib/account-avatar.ts`: tipo MIME permitido y peso máximo (`ACCOUNT_CONFIG.avatar`). El composable `useAvatarUpload` la envuelve con estado reactivo (archivo, vista previa, error) y se prueba en `useAvatarUpload.dom.test.ts`. El composable usa `shallowRef` para el archivo: un `ref` profundo lo envolvería en un proxy y `FormData.append` dejaría de reconocerlo.

`hasImage` decide entre mostrar la foto real de Clerk (incluida la copiada de Google) o caer a iniciales.

## Biblioteca personal

`/cuenta` es el dashboard del lector: perfil, métricas, "continuar leyendo", guardados y datos de cuenta en una sola página. Requiere sesión por dos vías (middleware y chequeo en la página) y nunca renderiza `userId` ni payloads de Clerk.

Los estantes salen de un contrato propio, `LibraryService`, para que el endpoint real no obligue a reescribir la página:

```text
/cuenta ──> useConfiguredLibraryService() ──> fixture  (hoy)
                                          └─> HTTP     (GET /library)
```

- El usuario no viaja en la URL: lo resuelve el endpoint desde la sesión.
- `LibrarySummary` separa `reading` (con `lastChapter` y `progress`) de `saved`.
- `PUBLIC_LIBRARY_SOURCE` elige el adapter, igual que `PUBLIC_CATALOG_SOURCE`.
- El fixture es determinista por sesión y marca `source: 'fixture'`. En ese modo cada lectura se enriquece con el capítulo más reciente que exista en el catálogo, para no enlazar a un 404.
- `/readlist` quedó retirado con un 301 a `/cuenta`: la lista solo tiene sentido para alguien identificado. `readingList` sigue existiendo como almacenamiento local del botón "Guardar" mientras el endpoint no gestione escrituras.

Pendiente de backend: `GET /library` (documentado en `library.endpoints.ts`) y la escritura del guardado. Hasta entonces, las tarjetas de "continuar" y los guardados muestran el ejemplo, no la actividad local.

## Visor

El lector (`/titulo/[slug]/[chapter]`) es una isla Vue (`MangaViewer`) con tres modos de lectura. `cascade` es la contraparte del scroll vertical continuo de la referencia y el `defaultMode`; `page` y `slider` conservan su gesto propio.

| Modo | Render | Gesto |
|---|---|---|
| `cascade` | columna vertical centrada (≤ `VIEWER_CONFIG.cascadeMaxWidthPx`) | scroll + hint inicial |
| `page` | una página con transición | swipe / click de mitades / pinch y doble tap zoom |
| `slider` | carrusel horizontal con snap | scroll horizontal |

El contador vive en la barra inferior del dock (junto a los controles de página); la navegación de capítulos ocupa la fila superior del dock, con enlaces etiquetados. El chrome se auto-oculta solo en fullscreen tras `VIEWER_CONFIG.chromeIdleMs`.

### Chrome en dos bandas

El visor separa **estructura** de **preferencias** para que el arte nunca quede cubierto:

| Banda | Contenido | Por qué |
|---|---|---|
| Header | Breadcrumb navegable, tabs de modo, Cerrar | Salir y cambiar *qué* se lee |
| Stage | Solo el arte | Nada flotante encima |
| Dock, fila 1 | Capítulo anterior / siguiente, etiquetados | Estructura, alcanzable con el pulgar |
| Dock, fila 2 | Navegación de página + botón `Ajustes` | Tarea de lectura + preferencias |

El breadcrumb del header es navegable: `Biblioteca` vuelve al catálogo, el título del manga vuelve a su ficha, y el capítulo actual es el final del rastro (`aria-current="page"`, sin enlace). En pantallas < 768px ocupa su propia fila en lugar de ocultarse, porque era la única vía de vuelta.

Los cinco botones flotantes anteriores (AUTO, zoom, tema, pantalla, guía) se consolidaron en un único botón que abre `ViewerAutoScrollPanel`, ahora **panel de ajustes** con tres secciones: reproducción, vista y ayuda. En cascada no hay flechas de página —el gesto es scroll— así que la barra muestra un readout `n/total` con progreso en vez de quedar vacía.

La fila de capítulos **cede altura según el modo** (`--vp-chapter-row`): en cascada mide 44px porque es la navegación principal; en página y slider baja a 38px y se compacta, porque ahí el objetivo táctil son las páginas.

### Zoom

Hay tres niveles (`VIEWER_ZOOM`: alejado 0.8, ajuste 1, acercado 1.4) expuestos como `zoom` en el estado, no como booleano. El panel ofrece `Alejar` y `Acercar` por separado más `Centrar` para volver a 1:1; el doble toque y el pinch siguen usando `toggleZoom`, que alterna entre ajuste y acercado.

La escala se aplica a la **medida del contenido**, no al contenedor: en página y slider al ancho de la página, y en cascada al ancho de la columna. Escalar un contenedor al 100% de ancho no tiene efecto visible, porque el layout vuelve a resolver el ancho contra su padre.

Persistencia: el **modo de lectura es una preferencia global** y vive en una **cookie** (`inkpxl-viewer-mode`), no en `localStorage`. La razón es de render: el modo decide qué rama del DOM se pinta dentro del stage, así que el servidor tiene que conocerlo antes del primer paint. `localStorage` no existe en el servidor, y leerlo en `onMounted` hacía que la página se sirviera en el modo por defecto y saltara al del lector tras hidratar.

El flujo es:

1. La ruta lee la cookie con `Astro.cookies.get()` y pasa `initialMode` ya resuelto al island.
2. El island pinta ese modo desde el servidor; no hay nada que re-aplicar al montar.
3. Al cambiar de modo, el cliente escribe la cookie para que la siguiente petición ya venga bien.

La cookie gana en el mount, de modo que un HTML prefetcheado obsoleto se autocorrige; cuando coinciden no hay repaint. Un valor en la clave previa `inkpxl-viewer-mode` de `localStorage` se migra.

El **progreso de página sigue siendo por capítulo** (`inkpxl-viewer-<storageKey>-page`) más query `?page=` (bidireccional, ver `useViewerPersistence` y `useViewerUrlSync`). Regla: no agregar valores a `READING_MODE` sin migrar `parseReadingMode` y sus tests, o los modos persistidos se perderían en silencio.

### Tour guiado (`features/viewer/tour/`)

El primer uso se explica con un tour de Driver.js, no con un modal. La capa de dominio es independiente del vendor:

| Archivo | Rol |
|---|---|
| `tour.types.ts` | Contratos: pasos, plan resuelto, copia, etiquetas |
| `tour.steps.ts` | El tour **como datos**: ancla, modo aplicado, placement y copy |
| `tour.plan.ts` | Resolución pura: filtra anclas ausentes, elige placement por ancho |
| `tour.anchors.ts` | Contrato `data-tour="<id>"`; un ancla ausente elimina su paso |
| `tour.storage.ts` (+ `tour.version.ts`) | Flag "visto" versionado; subir `TOUR_VERSION` re-pregunta |
| `tour.activity.ts` | Marca `html[data-viewer-tour="active"]` mientras corre |
| `tour.driver.ts` | **Único** módulo que importa Driver.js, detrás del port `ViewerTourEngine` |
| `useViewerTour.ts` | Coreografía: cuándo corre, aplica el modo real, restaura y persiste |

Reglas del tour:

- Cada paso de modo **cambia el modo real** del visor, para que el lector vea el gesto verdadero en vez de un diagrama.
- Al salir (completar, saltar, Escape) se restaura el modo previo; el tour nunca deja al lector en otro modo.
- Los modos que el tour demuestra **no se persisten** (`useViewerPersistence` los ignora mientras `isTourActive()`), porque son demostración, no elección.
- Mientras corre, el tour es dueño del teclado: `useViewerKeyboard` no procesa atajos detrás del overlay.
- El tour pausa el auto-scroll y es reversible siempre: `Saltar tour` está en cada paso, nunca es un `×` escondido.
- Replay: `Ajustes → Ayuda → GUÍA`, y atajo `?`. El copy de capítulos sale de `chapterPosition`/`chapterTotal`, que la ruta Astro calcula.
- Las anclas siguen el layout del dock: `chapter` y `controls` viven abajo y sus popovers apuntan hacia arriba (`side: 'top'`).
- El paso de ajustes marca `openSettings` para que el panel se abra antes de señalarlo. Solo ocurre en ≥768px: en móvil el panel cubre casi toda la pantalla y el popover taparía el contenido que describe.

Verificación manual del visor: 360/390px sin scroll horizontal, columna ≤ 880px a 1920px, fullscreen con auto-hide tras `chromeIdleMs`, y `?page=N` aterrizando en la página N. En el tour: los 7 pasos a 390px y 1440px, `Saltar tour` visible, y que el modo previo vuelva al salir.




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
