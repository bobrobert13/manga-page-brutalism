import type { Comment } from '@/types/comments';

/** Busca un comentario raíz o una respuesta en el árbol de una página. */
export function findComment(list: readonly Comment[], id: string): Comment | null {
  for (const root of list) {
    if (root.id === id) return root;
    const reply = root.replies.find((entry) => entry.id === id);
    if (reply) return reply;
  }
  return null;
}

/** Inserta una respuesta en su comentario raíz. */
export function appendReply(list: readonly Comment[], parentId: string, reply: Comment): Comment[] {
  return list.map((root) =>
    root.id === parentId ? { ...root, replies: [...root.replies, reply] } : root
  );
}

/** Reemplaza un comentario raíz o una respuesta manteniendo el resto del árbol. */
export function replaceComment(list: readonly Comment[], updated: Comment): Comment[] {
  return list.map((root) => {
    if (root.id === updated.id) return updated;
    if (!root.replies.some((reply) => reply.id === updated.id)) return root;
    return {
      ...root,
      replies: root.replies.map((reply) => (reply.id === updated.id ? updated : reply)),
    };
  });
}

/** Marca un comentario como eliminado conservando el hilo de respuestas. */
export function markCommentDeleted(list: readonly Comment[], id: string): Comment[] {
  const mark = (comment: Comment): Comment => ({
    ...comment,
    deleted: true,
    author: null,
    body: '',
    reactions: [],
    myReaction: null,
  });

  return list.map((root) => {
    if (root.id === id) return { ...mark(root), replies: root.replies };
    if (!root.replies.some((reply) => reply.id === id)) return root;
    return { ...root, replies: root.replies.map((r) => (r.id === id ? mark(r) : r)) };
  });
}

/** Suma el total de raíces y respuestas visibles en la lista. */
export function countThreads(list: readonly Comment[]): number {
  return list.reduce((total, root) => total + 1 + root.replies.length, 0);
}
