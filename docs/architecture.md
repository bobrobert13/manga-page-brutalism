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

## Chat en tiempo real

Un chat efímero entre lectores del **mismo manga**. No usa DB propia de chat ni
SaaS: el transporte es **Centrifugo** self-hosted, con **Redis** para que el
historial sobreviva a un deploy.

```text
[titulo/[slug]/[chapter].astro]  SSR · Clerk
        │ userId, mangaSlug
        ▼
  <ChatDock>                     cuarto control de .vp-dock__bar dentro de MangaViewer
        ├─ GET /api/chat/token ─► SSR + jose HS256 ─► { sub, info{name,avatar}, exp }
        ▼
  centrifuge-js ──wss──► [Centrifugo] ──► Redis 7 (AOF · noeviction)
        │                 presence · join/leave · history 72h
        └─ subscribe manga:{slug} · history(reverse) · presenceStats · publish
```

Decisiones que sostienen el modelo:

- **El chat es un control de la barra.** Vive dentro de `MangaViewer` para
  compartir `useViewerChromeVisible`, la altura táctil de 48px y el anclaje del
  panel relativo al control (como Ajustes). Antes flotaba fijo y tapaba Ajustes
  y la nav de página en móvil.
- **Sala por manga**, no por capítulo: `manga:<slug>`. Dos personas leyendo
  capítulos distintos de la misma obra comparten sala, y el contador dice
  cuántas hay leyendo.
- **La conversación se habilita con ≥2 lectores** (`CHAT_CONFIG.presenceThreshold`).
  Con uno solo no hay con quién hablar; el contador igual se muestra.
- **El autor lo pone el servidor.** El payload del mensaje es `{ text }`; el
  nombre y el avatar salen del claim `info` del JWT de conexión, así que el
  cliente no puede falsificarlos. El mismo `info` viaja en el historial.
- **Envío cliente → Centrifugo** (`allow_publish_for_subscriber`): sin hop al
  backend. El precio es que el texto no se valida server-side; se acota con
  `json_object`, 500 caracteres y throttle en el cliente. Si aparece abuso, el
  siguiente paso es `publish_proxy`, no reescribir la feature.
- **Recovery no es backlog.** `force_recovery` solo cubre reconexiones. En el
  primer subscribe el composable pide `history({ limit, reverse: true })`; sin
  eso, entrar a una sala con 40 mensajes mostraría una sala vacía.
- **`reverse: true` devuelve lo nuevo primero.** La inversión y el dedupe por
  `offset` viven en `features/chat/lib/chat-message.ts`, no en el template.
- **SSR-safe.** `centrifuge` se importa dinámicamente dentro del composable:
  nunca entra al grafo del servidor ni al bundle inicial.
- **Flag natural.** Sin `PUBLIC_CENTRIFUGO_URL` la isla no monta nada.

Configuración del namespace (`centrifugo/config.json`): `presence`,
`join_leave`, `force_push_join_leave`, `history_size: 200`,
`history_ttl: "72h"`, `force_recovery`, `publication_data_format: "json_object"`,
`channel_regex` y permisos `*_for_client` / `*_for_subscriber`.
`client.insecure` y `allow_publish_for_anonymous` quedan prohibidos.

Redis debe correr con `--maxmemory-policy noeviction`: con una política LRU
puede desalojar streams de historial sin avisar y romper el backlog.

| Archivo | Rol |
| --- | --- |
| `src/config/domain/chat.config.ts` | Canal, umbral, límites y URL (fachada de config) |
| `src/types/chat.ts` | `ChatMessage`, `ChatAuthor`, `ChatConnectionState` |
| `src/features/chat/lib/chat-message.ts` | Normalización, validación, dedupe y orden |
| `src/features/chat/lib/chat-presence.ts` | Conteo de lectores y gate de conversación |
| `src/features/chat/server/issue-chat-token.ts` | Claims y firma HS256 (inyectable) |
| `src/pages/api/chat/token.ts` | Adaptador SSR: sesión, perfil y respuesta |
| `src/composables/services/chat/useChatTokenService.ts` | Servicio cliente del token |
| `src/features/chat/composables/useChatChannel.ts` | Ciclo del canal sobre un port de `centrifuge` |
| `src/features/chat/components/ChatDock.vue` | Contador, panel y envío |

## Fragmentos

Un fragmento es un collage de hasta cuatro recortes normalizados sobre páginas
del capítulo que se está leyendo, con un pensamiento opcional de hasta 280
caracteres. El dueño decide si es público o privado; el modo privado responde
404 en todas las rutas públicas.

```text
Visor (FragmentDock → FragmentStudio)
        │  POST /api/fragments
        ▼
SQLite fragments.sqlite (volumen /app/data)
        ├── GET/PATCH/DELETE /api/fragments[/:id]  (dueño, Clerk)
        ├── PATCH /api/account/username            (dueño, Clerk)
        ├── /fragmento/[id]                        (público + pensamiento + share)
        ├── /perfil/[handle]                       (solo públicos, handle de Clerk)
        └── /api/og/fragment/[id]                  (PNG 1200×630, Satori+resvg)
```

Decisiones que sostienen el modelo:

- **Snapshot canónico.** Al crear, la ruta valida manga/capítulo/pageCount con
  el catálogo y guarda título, portada, patrón, acrónimo, cantidad de páginas y
  autor (`username`, nombre y avatar) en la fila. El perfil y el OG no consultan
  Clerk ni el catálogo en cada visita.
- **Mismo volumen, otra base.** `FRAGMENTS_DB_PATH` comparte `/app/data` con
  comentarios pero en un archivo propio; esquema idempotente con `node:sqlite`.
- **Recortes en SVG.** Las páginas son SVG generados; un recorte cambia el
  `viewBox` y sirve igual para miniaturas, canvas y tarjetas OG rasterizadas.
- **Compartir sin storage.** La tarjeta se dibuja en canvas (1080px de ancho),
  se comparte como archivo con Web Share API o se descarga, y el enlace público
  se copia al portapapeles. La preview social es un PNG generado al vuelo.
- **Sin integración con comentarios.** En esta rama comentarios queda intacto:
  el fragmento se comparte pegando PNG o enlace.
- **Username obligatorio, configurable en contexto.** Clerk expone `username`
  en `AccountProfile`; sin él guardar responde `username_required`.
  `FragmentStudio` muestra un campo inline dentro del modal (sin redirigir) y
  lo guarda con `PATCH /api/account/username` (`clerkClient.users.updateUser`);
  al confirmarlo reintenta el guardado. `/cuenta` ofrece el mismo formulario.
  Requiere identificar usuarios por **username** en Clerk Dashboard.

| Archivo | Rol |
| --- | --- |
| `src/config/domain/fragments.config.ts` | Límites, layouts, handles y ruta OG |
| `src/features/fragments/lib/fragment-validation.ts` | Validación pura de borradores |
| `src/features/fragments/lib/fragment-crops.ts` | Recorte SVG, data URI y drag normalizado |
| `src/features/fragments/lib/fragment-card*.ts` | Layout y dibujo de tarjeta PNG |
| `src/features/fragments/server/fragments.repository.ts` | SQLite: crear, listar, perfil, editar, borrar |
| `src/features/fragments/server/og-card.ts` | Tarjeta OG 1200×630 con Satori + resvg |
| `src/features/fragments/components/FragmentStudio.vue` | Dialog de recorte y collage en el visor |
| `src/features/fragments/components/FragmentsManager.vue` | Gestión en `/cuenta` |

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
