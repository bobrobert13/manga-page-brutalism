import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import ShareButton from './ShareButton.vue';

describe('ShareButton', () => {
  const wrappers = new Set<VueWrapper>();

  function setup() {
    const wrapper = mount(ShareButton, {
      props: { title: 'BERSERK', url: 'https://inkpxl.example/titulo/berserk' },
    });
    wrappers.add(wrapper);
    return wrapper;
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses the Web Share API when the browser provides it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share });

    const wrapper = setup();
    await wrapper.get('button').trigger('click');

    expect(share).toHaveBeenCalledWith({
      title: 'BERSERK',
      url: 'https://inkpxl.example/titulo/berserk',
    });
  });

  it('falls back to the clipboard and confirms the copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const wrapper = setup();
    await wrapper.get('button').trigger('click');
    await wrapper.vm.$nextTick();

    expect(writeText).toHaveBeenCalledWith('https://inkpxl.example/titulo/berserk');
    expect(wrapper.text()).toContain('Copiado');
  });

  it('announces the confirmation politely', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const wrapper = setup();
    await wrapper.get('button').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="status"]').text()).toContain('Copiado');
  });
});
