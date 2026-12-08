import { describe, expect, it } from 'vitest';
import { accountDisplayName, accountInitials } from './account-initials';

describe('accountDisplayName', () => {
  it('prefers the name Clerk already has', () => {
    expect(
      accountDisplayName({ firstName: 'Guts', username: 'gs', primaryEmail: 'other@mail.com' })
    ).toBe('Guts');
  });

  it('derives a name from the email when the account is new', () => {
    expect(
      accountDisplayName({ firstName: null, username: null, primaryEmail: 'guts.slayer@mail.com' })
    ).toBe('Guts Slayer');
  });

  it('falls back to the username, then to a generic label', () => {
    expect(accountDisplayName({ firstName: null, username: 'gs', primaryEmail: null })).toBe('gs');
    expect(accountDisplayName({ firstName: null, username: null, primaryEmail: null })).toBe(
      'lector/a'
    );
  });
});

describe('accountInitials', () => {
  it('uses the first letter of the greeting and the last name', () => {
    expect(
      accountInitials({
        firstName: 'Guts',
        lastName: 'Reader',
        username: null,
        primaryEmail: 'x@mail.com',
      })
    ).toBe('GR');
  });

  it('derives initials from the email when there is no name', () => {
    expect(
      accountInitials({
        firstName: null,
        lastName: null,
        username: null,
        primaryEmail: 'guts.slayer@mail.com',
      })
    ).toBe('G');
  });

  it('falls back to a fixed pair when nothing is available', () => {
    expect(
      accountInitials({ firstName: null, lastName: null, username: null, primaryEmail: null })
    ).toBe('IK');
  });
});
