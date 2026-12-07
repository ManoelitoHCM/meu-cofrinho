import { formatInviteCode, isInviteCodeComplete, normalizeInviteCode } from './invite-code';

describe('normalizeInviteCode', () => {
  it('should keep letters and numbers in upper case, up to 8', () => {
    expect(normalizeInviteCode('abcd-efgh')).toBe('ABCDEFGH');
    expect(normalizeInviteCode(' ab cd ')).toBe('ABCD');
    expect(normalizeInviteCode('ABCDEFGHJK')).toBe('ABCDEFGH');
  });
});

describe('formatInviteCode', () => {
  it('should add the dash after the fourth symbol', () => {
    expect(formatInviteCode('abc')).toBe('ABC');
    expect(formatInviteCode('abcd')).toBe('ABCD');
    expect(formatInviteCode('abcde')).toBe('ABCD-E');
    expect(formatInviteCode('ABCD-EFGH')).toBe('ABCD-EFGH');
  });
});

describe('isInviteCodeComplete', () => {
  it('should accept 8 symbols of the alphabet', () => {
    expect(isInviteCodeComplete('abcd-efgh')).toBe(true);
    expect(isInviteCodeComplete('2345-6789')).toBe(true);
  });

  it('should reject short codes and symbols outside the alphabet', () => {
    expect(isInviteCodeComplete('ABCD-EFG')).toBe(false);
    expect(isInviteCodeComplete('ABCD-EFGO')).toBe(false);
    expect(isInviteCodeComplete('ABCD-EFG1')).toBe(false);
  });
});
