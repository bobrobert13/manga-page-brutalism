import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import SaveToListButton from './SaveToListButton.vue';

describe('SaveToListButton', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(scope = 'user-1', slug = 'berserk') {
    const wrapper = mount(SaveToListButton, { props: { scope, slug } });
    wrappers.add(wrapper);
    return wrapper;
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('starts unsaved and toggles aria-pressed when saved', async () => {
    const wrapper = setup();

    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false');

    await wrapper.get('button').trigger('click');

    expect(wrapper.get('button').attributes('aria-pressed')).toBe('true');
    expect(wrapper.text()).toContain('Guardado');
  });

  it('persists the saved state across a remount', async () => {
    const first = setup();
    await first.get('button').trigger('click');
    first.unmount();
    wrappers.delete(first);

    const second = setup();
    expect(second.get('button').attributes('aria-pressed')).toBe('true');
  });

  it('removes the title on a second click', async () => {
    const wrapper = setup();

    await wrapper.get('button').trigger('click');
    await wrapper.get('button').trigger('click');

    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false');
    expect(wrapper.text()).toContain('Añadir');
  });

  it('sends a signed-out visitor to sign in before saving', () => {
    const wrapper = mount(SaveToListButton, {
      props: { scope: 'guest', slug: 'berserk', signedIn: false },
    });
    wrappers.add(wrapper);

    const link = wrapper.get('a');

    expect(link.text()).toContain('Ingresar para guardar');
    expect(link.attributes('href')).toBe('/login?redirect_url=%2Ftitulo%2Fberserk');
    expect(wrapper.find('button').exists()).toBe(false);
  });
});
