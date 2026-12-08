import { describe, expect, it, vi } from 'vitest';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import { useAvatarUpload } from './useAvatarUpload';

function fileOf(type: string, bytes: number, name = 'photo'): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

/** Sustituye `URL.createObjectURL`, que happy-dom no implementa con blobs reales. */
function withObjectUrl(impl: (file: File) => string) {
  return vi.fn(impl);
}

describe('useAvatarUpload', () => {
  it('starts with no file, no preview and no error', () => {
    const { result } = mountComposable(() => useAvatarUpload(withObjectUrl(() => 'blob:preview')));

    expect(result.file.value).toBeNull();
    expect(result.previewUrl.value).toBeNull();
    expect(result.error.value).toBeNull();
    expect(result.hasFile.value).toBe(false);
  });

  it('accepts a valid file and exposes a preview url', () => {
    const createObjectUrl = withObjectUrl(() => 'blob:preview');
    const { result } = mountComposable(() => useAvatarUpload(createObjectUrl));
    const file = fileOf('image/png', 1024);

    const validation = result.select(file);

    expect(validation.ok).toBe(true);
    expect(result.file.value).toBe(file);
    expect(result.previewUrl.value).toBe('blob:preview');
    expect(result.hasFile.value).toBe(true);
    expect(createObjectUrl).toHaveBeenCalledWith(file);
  });

  it('rejects an unsupported type and keeps the error', () => {
    const { result } = mountComposable(() => useAvatarUpload(withObjectUrl(() => 'blob:preview')));

    const validation = result.select(fileOf('image/gif', 1024));

    expect(validation.ok).toBe(false);
    expect(result.file.value).toBeNull();
    expect(result.hasFile.value).toBe(false);
    expect(result.error.value).toBe('Usá una imagen PNG, JPG o WebP.');
  });

  it('rejects a file above the size limit with a readable message', () => {
    const { result } = mountComposable(() => useAvatarUpload(withObjectUrl(() => 'blob:preview')));

    result.select(fileOf('image/jpeg', 5 * 1024 * 1024));

    expect(result.file.value).toBeNull();
    expect(result.error.value).toContain('MB');
  });

  it('clears a previous selection when the next file is invalid', () => {
    const { result } = mountComposable(() => useAvatarUpload(withObjectUrl(() => 'blob:preview')));
    result.select(fileOf('image/png', 1024));

    result.select(fileOf('image/gif', 1024));

    expect(result.file.value).toBeNull();
    expect(result.previewUrl.value).toBeNull();
    expect(result.error.value).not.toBeNull();
  });

  it('reset clears the file, the preview and the error', () => {
    const { result } = mountComposable(() => useAvatarUpload(withObjectUrl(() => 'blob:preview')));
    result.select(fileOf('image/gif', 1024));

    result.reset();

    expect(result.file.value).toBeNull();
    expect(result.previewUrl.value).toBeNull();
    expect(result.error.value).toBeNull();
  });

  it('keeps working without an object url implementation', () => {
    const { result } = mountComposable(() => useAvatarUpload(() => ''));

    result.select(fileOf('image/png', 1024));

    expect(result.file.value).not.toBeNull();
    expect(result.previewUrl.value).toBeNull();
    expect(result.error.value).toBeNull();
  });
});
