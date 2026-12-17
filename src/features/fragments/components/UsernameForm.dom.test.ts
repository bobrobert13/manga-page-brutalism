import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountProfile } from '@/composables/services/account/account.types';

const hoisted = vi.hoisted(() => ({
  setUsername: vi.fn(),
}));

vi.mock('@/composables/services/account/useAccountHttpService', () => ({
  useAccountHttpService: () => ({ setUsername: hoisted.setUsername }),
}));

import UsernameForm from './UsernameForm.vue';

const PROFILE: AccountProfile = {
  id: 'user_1',
  username: 'guts_01',
  firstName: 'Guts',
  lastName: null,
  primaryEmail: null,
  imageUrl: '',
  createdAt: 0,
};

beforeEach(() => {
  hoisted.setUsername.mockReset();
  hoisted.setUsername.mockResolvedValue({ ok: true, data: PROFILE });
});

describe('UsernameForm', () => {
  it('renders nothing when the reader already has a username', () => {
    const wrapper = mount(UsernameForm, { props: { username: 'guts' } });
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.find('#account-username').exists()).toBe(false);
  });

  it('normalizes and saves a username, then confirms it', async () => {
    const wrapper = mount(UsernameForm, { props: { username: null } });
    expect(wrapper.get('label[for="account-username"]').text()).toBe('Nombre de usuario');

    await wrapper.get('#account-username').setValue('  Guts_01 ');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(hoisted.setUsername).toHaveBeenCalledWith('guts_01');
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.get('[role="status"]').text()).toBe('@guts_01 · Nombre de usuario guardado.');
  });

  it('validates empty and malformed usernames before calling the server', async () => {
    const wrapper = mount(UsernameForm, { props: { username: null } });
    const input = wrapper.get('#account-username');

    await input.setValue('   ');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[role="alert"]').text()).toContain('Escribí');

    await input.setValue('con espacios');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[role="alert"]').text()).toContain('no es válido');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(hoisted.setUsername).not.toHaveBeenCalled();
  });

  it('shows server conflicts inline and keeps the form open', async () => {
    hoisted.setUsername.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'username_taken',
        message: 'Ese nombre de usuario ya está en uso.',
        status: 409,
      },
    });
    const wrapper = mount(UsernameForm, { props: { username: null } });

    await wrapper.get('#account-username').setValue('guts');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe('Ese nombre de usuario ya está en uso.');
    expect(wrapper.find('form').exists()).toBe(true);
  });
});
