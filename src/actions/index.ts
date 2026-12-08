import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import {
  buildProfileUpdate,
  defaultProfileValues,
  profileValues,
  toAccountValue,
  validateProfileUpdate,
} from '@/composables/services/account/account-profile';
import { useAccountService } from '@/composables/services/account/useAccountService';
import type {
  AccountUpdateResult,
  AccountValues,
} from '@/composables/services/account/account.types';
import { validateAvatarFile } from '@/features/account/lib/account-avatar';

/**
 * Guarda el perfil editable (`firstName`, `username`).
 *
 * El formulario vive en `/cuenta` y postea a esa misma ruta: Astro ejecuta esta
 * action y deja el resultado en `Astro.getActionResult()`, así que el guardado
 * funciona sin JavaScript en el cliente.
 *
 * El apellido queda fuera a propósito: no se pide, y el que llegue desde Clerk
 * (por ejemplo de un login con Google) se conserva intacto.
 */
export const server = {
  saveAccountProfile: defineAction({
    accept: 'form',
    input: z.object({
      firstName: z.string().optional(),
      username: z.string().optional(),
    }),
    async handler(input, context): Promise<AccountUpdateResult> {
      const { userId } = context.locals.auth();

      const service = useAccountService(context);
      const current = userId ? await service.getProfile(userId) : null;

      // Si el perfil no se pudo leer, igual repintamos lo que se envió.
      const values: AccountValues = {
        firstName: toAccountValue(input.firstName),
        username: toAccountValue(input.username),
      };

      if (!userId) {
        return { status: 'failed', message: 'Tu sesión expiró. Volvé a ingresar.', values };
      }

      if (!current?.ok) {
        return {
          status: 'failed',
          message: current?.error.message ?? 'No pudimos cargar tu perfil.',
          values,
        };
      }

      const update = buildProfileUpdate(values, profileValues(current.data));
      if (Object.keys(update).length === 0) {
        return { status: 'unchanged', message: 'No había nada nuevo para guardar.', values };
      }

      const errors = validateProfileUpdate(update);
      if (Object.keys(errors).length > 0) {
        return { status: 'invalid', message: 'Revisá los campos marcados.', values, errors };
      }

      const saved = await service.updateProfile(userId, update);
      if (!saved.ok) {
        // El único rechazo de validación que puede venir de Clerk acá es el
        // usuario (`firstName` no tiene reglas propias más allá del largo, que
        // ya se validó arriba), así que se marca en su campo.
        if (saved.error.code === 'validation') {
          return {
            status: 'invalid',
            message: saved.error.message,
            values,
            errors: { username: saved.error.message },
          };
        }

        return { status: 'failed', message: saved.error.message, values };
      }

      return {
        status: 'saved',
        message: 'Perfil actualizado.',
        values: defaultProfileValues(saved.data),
      };
    },
  }),

  /**
   * Reemplaza la foto de perfil. Se usa desde la isla del dashboard, así que el
   * envío puede llevar el archivo tal cual (FormData) y la respuesta se maneja
   * sin recargar la página.
   *
   * La validación se repite acá aunque el navegador ya la hizo: un cliente
   * puede mandar cualquier cosa, y no queremos gastar rate limit de Clerk con
   * archivos que van a fallar.
   */
  updateAccountAvatar: defineAction({
    accept: 'form',
    input: z.object({
      file: z.instanceof(File),
    }),
    async handler(input, context) {
      const { userId } = context.locals.auth();
      if (!userId) {
        return { ok: false as const, message: 'Tu sesión expiró. Volvé a ingresar.' };
      }

      const validation = validateAvatarFile(input.file);
      if (!validation.ok) {
        return { ok: false as const, message: validation.message };
      }

      const saved = await useAccountService(context).updateAvatar(userId, validation.file);
      if (!saved.ok) {
        return { ok: false as const, message: saved.error.message };
      }

      return {
        ok: true as const,
        message: 'Foto actualizada.',
        imageUrl: saved.data.imageUrl,
      };
    },
  }),
};
