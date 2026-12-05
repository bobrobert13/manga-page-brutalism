/**
 * The guided tour, authored as data.
 *
 * Order encodes the reader's job on first visit: where the chapter lives, which
 * ways exist to read it, how each one advances, what else is reachable, and how
 * to leave. Each mode step applies its mode so the spotlighted element shows
 * the real reading experience rather than an illustration of it.
 */
import { READING_MODE } from '@/config/index.config';
import type { ViewerTourStep, ViewerTourCopyContext, ViewerTourCopy } from './tour.types';

function chapterCountLabel(context: ViewerTourCopyContext): string {
  if (context.chapterTotal <= 0) return '';
  if (context.chapterTotal === 1) return 'Este título tiene un solo capítulo.';
  return `Este título tiene ${context.chapterTotal} capítulos.`;
}

function navCopy(context: ViewerTourCopyContext): string {
  if (!context.hasChapterNav) return 'No hay capítulos anteriores ni siguientes.';
  return 'Las flechas ‹ › cambian de capítulo sin salir del visor.';
}

export const VIEWER_TOUR_STEPS: readonly ViewerTourStep[] = [
  {
    id: 'chapter',
    anchor: 'chapter',
    mode: null,
    placement: {
      compact: { side: 'top', align: 'center' },
      wide: { side: 'top', align: 'start' },
    },
    buildCopy: (context) => ({
      title: 'Capítulo y progreso',
      description: [
        `${context.mangaTitle} · Capítulo ${context.chapterNumber}.`,
        chapterCountLabel(context),
        navCopy(context),
      ]
        .filter(Boolean)
        .join(' '),
    }),
  },
  {
    id: 'modes',
    anchor: 'modes',
    mode: null,
    placement: {
      compact: { side: 'bottom', align: 'center' },
      wide: { side: 'bottom', align: 'center' },
    },
    buildCopy: () => ({
      title: 'Tres modos de lectura',
      description:
        'Cascada, Página y Slider. Cambiá cuando quieras con estas pestañas: el visor recuerda tu modo.',
    }),
  },
  {
    id: 'page',
    anchor: 'stage',
    mode: READING_MODE.page,
    placement: {
      compact: { side: 'bottom', align: 'center' },
      wide: { side: 'right', align: 'center' },
    },
    buildCopy: () => ({
      title: 'Modo Página',
      description:
        'Tocá la mitad izquierda para volver y la derecha para avanzar. Deslizá, o doble toque para ampliar.',
    }),
  },
  {
    id: 'cascade',
    anchor: 'stage',
    mode: READING_MODE.cascade,
    placement: {
      compact: { side: 'bottom', align: 'center' },
      wide: { side: 'right', align: 'center' },
    },
    buildCopy: () => ({
      title: 'Modo Cascada',
      description: 'Deslizá hacia arriba para seguir leyendo. La historia avanza sin cortes.',
    }),
  },
  {
    id: 'slider',
    anchor: 'stage',
    mode: READING_MODE.slider,
    placement: {
      compact: { side: 'bottom', align: 'center' },
      wide: { side: 'right', align: 'center' },
    },
    buildCopy: () => ({
      title: 'Modo Slider',
      description: 'Deslizá en horizontal y soltá: cada página se acomoda sola al centro.',
    }),
  },
  {
    id: 'controls',
    anchor: 'controls',
    mode: null,
    openSettings: true,
    placement: {
      // The panel occupies the lower half, so the popover stays clear of it.
      compact: { side: 'top', align: 'end' },
      wide: { side: 'left', align: 'center' },
    },
    buildCopy: () => ({
      title: 'Ajustes de lectura',
      description:
        'AUTO reproduce el capítulo solo. También zoom, tema claro u oscuro, pantalla completa y la guía.',
    }),
  },
  {
    id: 'close',
    anchor: 'close',
    mode: null,
    placement: {
      compact: { side: 'bottom', align: 'end' },
      wide: { side: 'bottom', align: 'end' },
    },
    buildCopy: () => ({
      title: 'Volver al detalle',
      description: 'Cerrá el visor para volver a la ficha del manga y elegir otro capítulo.',
    }),
  },
];

export function tourStepCopy(step: ViewerTourStep, context: ViewerTourCopyContext): ViewerTourCopy {
  return step.buildCopy(context);
}
