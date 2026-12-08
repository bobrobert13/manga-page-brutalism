import { describe, expect, it } from 'vitest';
import { ACCOUNT_CONFIG } from '@/config/index.config';
import {
  buildProfileUpdate,
  defaultProfileValues,
  emailLocalPart,
  profileValues,
  suggestNameFromEmail,
  suggestUsernameFromEmail,
  toAccountValue,
  validateProfileUpdate,
} from './account-profile';
import type { AccountValues } from './account.types';

const CURRENT: AccountValues = {
  firstName: 'Guts',
  username: 'gutsslayer',
};

function values(overrides: Partial<AccountValues> = {}): AccountValues {
  return { ...CURRENT, ...overrides };
}

describe('toAccountValue', () => {
  it('trims surrounding whitespace', () => {
    expect(toAccountValue('  Guts  ')).toBe('Guts');
  });

  it('collapses null and undefined to an empty string', () => {
    expect(toAccountValue(null)).toBe('');
    expect(toAccountValue(undefined)).toBe('');
  });
});

describe('profileValues', () => {
  it('reads only the editable fields', () => {
    expect(profileValues({ firstName: ' Guts ', username: null })).toEqual({
      firstName: 'Guts',
      username: '',
    });
  });
});

describe('emailLocalPart', () => {
  it('returns what comes before the at sign', () => {
    expect(emailLocalPart('guts.slayer@mail.com')).toBe('guts.slayer');
  });

  it('returns an empty string when there is no usable local part', () => {
    expect(emailLocalPart(null)).toBe('');
    expect(emailLocalPart('')).toBe('');
    expect(emailLocalPart('@mail.com')).toBe('');
  });
});

describe('suggestNameFromEmail', () => {
  it('capitalizes and separates the local part', () => {
    expect(suggestNameFromEmail('guts.slayer@mail.com')).toBe('Guts Slayer');
    expect(suggestNameFromEmail('guts_slayer@mail.com')).toBe('Guts Slayer');
    expect(suggestNameFromEmail('guts-slayer@mail.com')).toBe('Guts Slayer');
  });

  it('keeps a single word as is', () => {
    expect(suggestNameFromEmail('guts@mail.com')).toBe('Guts');
  });

  it('respects the name length limit', () => {
    const long = `${'a'.repeat(80)}@mail.com`;

    expect(suggestNameFromEmail(long).length).toBeLessThanOrEqual(ACCOUNT_CONFIG.limits.name);
  });

  it('returns an empty string without an email', () => {
    expect(suggestNameFromEmail(null)).toBe('');
    expect(suggestNameFromEmail('')).toBe('');
  });
});

describe('suggestUsernameFromEmail', () => {
  it('drops characters Clerk does not accept', () => {
    expect(suggestUsernameFromEmail('guts.slayer+tag@mail.com')).toBe('gutsslayertag');
  });

  it('keeps allowed separators', () => {
    expect(suggestUsernameFromEmail('guts_slayer-95@mail.com')).toBe('guts_slayer-95');
  });

  it('returns an empty string when the result is too short', () => {
    expect(suggestUsernameFromEmail('ab@mail.com')).toBe('');
  });

  it('respects the username length limit', () => {
    const long = `${'a'.repeat(90)}@mail.com`;

    expect(suggestUsernameFromEmail(long).length).toBeLessThanOrEqual(
      ACCOUNT_CONFIG.limits.username.max
    );
  });

  it('returns an empty string without an email', () => {
    expect(suggestUsernameFromEmail(null)).toBe('');
  });
});

describe('defaultProfileValues', () => {
  it('falls back to the email when Clerk has no name or username', () => {
    expect(
      defaultProfileValues({
        firstName: null,
        username: null,
        primaryEmail: 'guts.slayer@mail.com',
      })
    ).toEqual({ firstName: 'Guts Slayer', username: 'gutsslayer' });
  });

  it('keeps what Clerk already has', () => {
    expect(
      defaultProfileValues({
        firstName: 'Guts',
        username: 'gutsslayer',
        primaryEmail: 'other@mail.com',
      })
    ).toEqual({ firstName: 'Guts', username: 'gutsslayer' });
  });

  it('leaves fields empty when there is nothing to derive', () => {
    expect(defaultProfileValues({ firstName: null, username: null, primaryEmail: null })).toEqual({
      firstName: '',
      username: '',
    });
  });
});

describe('buildProfileUpdate', () => {
  it('returns nothing when the values did not change', () => {
    expect(buildProfileUpdate(values(), CURRENT)).toEqual({});
  });

  it('sends only the fields that changed', () => {
    expect(buildProfileUpdate(values({ firstName: 'Griffith' }), CURRENT)).toEqual({
      firstName: 'Griffith',
    });
  });

  it('ignores an emptied field so the stored value survives', () => {
    expect(buildProfileUpdate(values({ username: '   ' }), CURRENT)).toEqual({});
  });

  it('trims before comparing, so padding is not a change', () => {
    expect(buildProfileUpdate(values({ firstName: '  Guts  ' }), CURRENT)).toEqual({});
  });
});

describe('validateProfileUpdate', () => {
  it('accepts a valid update', () => {
    expect(validateProfileUpdate({ firstName: 'Guts', username: 'guts_95-x' })).toEqual({});
  });

  it('rejects a name above the limit', () => {
    const long = 'a'.repeat(ACCOUNT_CONFIG.limits.name + 1);

    expect(validateProfileUpdate({ firstName: long }).firstName).toBeDefined();
  });

  it('rejects a username below the minimum', () => {
    const short = 'a'.repeat(ACCOUNT_CONFIG.limits.username.min - 1);

    expect(validateProfileUpdate({ username: short }).username).toBeDefined();
  });

  it('rejects a username with unsupported characters', () => {
    expect(validateProfileUpdate({ username: 'guts slayer' }).username).toBeDefined();
    expect(validateProfileUpdate({ username: 'guts@slayer' }).username).toBeDefined();
  });

  it('ignores fields that are not part of the update', () => {
    expect(validateProfileUpdate({})).toEqual({});
  });
});
