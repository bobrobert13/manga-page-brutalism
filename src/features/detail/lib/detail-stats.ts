/**
 * Detail-page stats derived from the title itself.
 *
 * Previously every detail page reused one hardcoded Berserk stat block
 * ("374+ capítulos", "41+ volúmenes", "9.6"), which contradicted the rows
 * rendered below it for any other title.
 */
import type { Chapter, Manga, Stat } from '@/types/manga';

export function buildDetailStats(manga: Manga, chapters: readonly Chapter[]): readonly Stat[] {
  return [
    {
      label: 'Capítulos',
      value: String(chapters.length),
      tone: 'ink',
      hint: chapters.length > 0 ? 'Publicados en la biblioteca' : 'Próximamente',
    },
    {
      label: 'Volúmenes',
      value: manga.volumeCount,
      tone: 'paper',
      hint: manga.status === 'Completo' ? 'Serie completa' : 'Tankōbon · En curso',
    },
    {
      label: 'Calificación',
      value: `★ ${manga.rating}`,
      tone: 'yellow',
      hint: 'Valoración de lectores',
    },
    {
      label: 'Lectores',
      value: '—',
      tone: 'paper',
      hint: 'Disponible con tu cuenta',
    },
  ];
}
