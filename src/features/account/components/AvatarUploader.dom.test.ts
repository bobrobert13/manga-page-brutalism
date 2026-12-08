import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { actions } from 'astro:actions';
import AvatarUploader from './AvatarUploader.vue';

const updateAccountAvatar = vi.mocked(actions.updateAccountAvatar);

function mountUploader(props: { imageUrl?: string | null; initials?: string } = {}) {
  return mount(AvatarUploader, {
    props: { imageUrl: props.imageUrl ?? null, initials: props.initials ?? 'GS' },
  });
}

function fileInput(wrapper: VueWrapper) {
  return wrapper.get('input[type="file"]');
}

/** Asigna archivos al input sin pasar por el selector del sistema. */
async function chooseFile(wrapper: VueWrapper, file: File): Promise<void> {
  const input = fileInput(wrapper).element as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await fileInput(wrapper).trigger('change');
}

describe('AvatarUploader', () => {
  beforeEach(() => {
    vi.mocked(updateAccountAvatar).mockReset();
  });

  it('shows the current photo when the profile has one', () => {
    const wrapper = mountUploader({ imageUrl: 'https://images.test/me.png' });

    expect(wrapper.get('img').attributes('src')).toBe('https://images.test/me.png');
  });

  it('shows initials when there is no photo', () => {
    const wrapper = mountUploader();

    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('GS');
  });

  it('only reveals the save actions after a valid file is chosen', async () => {
    const wrapper = mountUploader();
    expect(wrapper.findAll('button')).toHaveLength(0);

    await chooseFile(wrapper, new File([new Uint8Array(8)], 'me.png', { type: 'image/png' }));

    expect(wrapper.text()).toContain('Guardar foto');
    expect(wrapper.text()).toContain('Cancelar');
  });

  it('rejects an unsupported file before calling the action', async () => {
    const wrapper = mountUploader();

    await chooseFile(wrapper, new File([new Uint8Array(8)], 'me.gif', { type: 'image/gif' }));

    expect(wrapper.get('[role="alert"]').text()).toContain('PNG, JPG o WebP');
    expect(updateAccountAvatar).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('Guardar foto');
  });

  it('sends the file and shows the new image on success', async () => {
    vi.mocked(updateAccountAvatar).mockResolvedValue({
      data: { ok: true, message: 'Foto actualizada.', imageUrl: 'https://images.test/new.png' },
      error: undefined,
    } as never);

    const wrapper = mountUploader();
    await chooseFile(wrapper, new File([new Uint8Array(8)], 'me.png', { type: 'image/png' }));
    await wrapper.get('button').trigger('click');

    expect(updateAccountAvatar).toHaveBeenCalledOnce();
    expect(wrapper.get('img').attributes('src')).toBe('https://images.test/new.png');
    expect(wrapper.get('[role="status"]').text()).toContain('Foto actualizada.');
  });

  it('shows the server message when the upload fails', async () => {
    vi.mocked(updateAccountAvatar).mockResolvedValue({
      data: { ok: false, message: 'La imagen pesa 9,0 MB y el máximo es 4,0 MB.' },
      error: undefined,
    } as never);

    const wrapper = mountUploader();
    await chooseFile(wrapper, new File([new Uint8Array(8)], 'me.png', { type: 'image/png' }));
    await wrapper.get('button').trigger('click');

    expect(wrapper.get('[role="alert"]').text()).toContain('máximo es 4,0 MB');
  });

  it('clears the selection on cancel', async () => {
    const wrapper = mountUploader({ imageUrl: 'https://images.test/me.png' });
    await chooseFile(wrapper, new File([new Uint8Array(8)], 'me.png', { type: 'image/png' }));

    const cancel = wrapper.findAll('button').find((button) => button.text() === 'Cancelar');
    await cancel?.trigger('click');

    expect(wrapper.text()).not.toContain('Guardar foto');
    expect(wrapper.get('img').attributes('src')).toBe('https://images.test/me.png');
  });
});
