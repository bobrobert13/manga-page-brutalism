import { describe, expect, it } from 'vitest';
import { ACCOUNT_CONFIG } from '@/config/index.config';
import {
  avatarAcceptAttribute,
  formatBytes,
  validateAvatarFile,
  type AvatarConstraints,
} from './account-avatar';

const CONSTRAINTS: AvatarConstraints = {
  acceptedTypes: ['image/png', 'image/jpeg', 'image/webp'],
  maxBytes: 1024 * 1024,
};

function fileOf(type: string, bytes: number, name = 'photo'): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe('formatBytes', () => {
  it('uses megabytes with a comma decimal separator', () => {
    expect(formatBytes(3.2 * 1024 * 1024)).toBe('3,2 MB');
  });

  it('uses kilobytes below one megabyte', () => {
    expect(formatBytes(2048)).toBe('2 KB');
  });

  it('never reports zero kilobytes for a tiny file', () => {
    expect(formatBytes(10)).toBe('1 KB');
  });

  it('handles a non-positive size', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(-5)).toBe('0 KB');
  });
});

describe('avatarAcceptAttribute', () => {
  it('joins the accepted types for the input', () => {
    expect(avatarAcceptAttribute(CONSTRAINTS)).toBe('image/png,image/jpeg,image/webp');
  });

  it('defaults to the configured types', () => {
    expect(avatarAcceptAttribute()).toBe(ACCOUNT_CONFIG.avatar.acceptedTypes.join(','));
  });
});

describe('validateAvatarFile', () => {
  it('accepts a supported image within the limit', () => {
    const file = fileOf('image/png', 1024);

    expect(validateAvatarFile(file, CONSTRAINTS)).toEqual({ ok: true, file });
  });

  it('rejects a missing file', () => {
    expect(validateAvatarFile(null, CONSTRAINTS)).toEqual({
      ok: false,
      message: 'Elegí una imagen para tu foto.',
    });
  });

  it('rejects an unsupported type', () => {
    const result = validateAvatarFile(fileOf('image/gif', 1024), CONSTRAINTS);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toBe('Usá una imagen PNG, JPG o WebP.');
  });

  it('rejects an empty file', () => {
    const result = validateAvatarFile(fileOf('image/png', 0), CONSTRAINTS);

    expect(!result.ok && result.message).toBe('La imagen está vacía.');
  });

  it('rejects a file above the limit and says both sizes', () => {
    const result = validateAvatarFile(fileOf('image/jpeg', CONSTRAINTS.maxBytes + 1), CONSTRAINTS);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toBe('La imagen pesa 1,0 MB y el máximo es 1,0 MB.');
  });

  it('accepts a file exactly at the limit', () => {
    const file = fileOf('image/webp', CONSTRAINTS.maxBytes);

    expect(validateAvatarFile(file, CONSTRAINTS).ok).toBe(true);
  });
});
