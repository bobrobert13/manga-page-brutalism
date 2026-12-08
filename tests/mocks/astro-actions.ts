/**
 * Stub de `astro:actions` para Vitest.
 *
 * Astro registra ese módulo virtual en build/dev; los tests de islas corren sin
 * Astro, así que se aliasa a este archivo. Cada test decide el comportamiento
 * con `vi.mock('astro:actions')` o reasignando los métodos.
 */
import { vi } from 'vitest';

export const actions = {
  saveAccountProfile: vi.fn(),
  updateAccountAvatar: vi.fn(),
};
