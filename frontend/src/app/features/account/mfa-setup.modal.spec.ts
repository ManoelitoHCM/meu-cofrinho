import { groupSecret } from './mfa-setup.modal';

describe('groupSecret', () => {
  it('should split the key in groups of 4, easier to type in the authenticator app', () => {
    expect(groupSecret('JBSWY3DPEHPK3PXPJBSW')).toBe('JBSW Y3DP EHPK 3PXP JBSW');
    expect(groupSecret('ABCDEF')).toBe('ABCD EF');
  });

  it('should return an empty text for an empty key', () => {
    expect(groupSecret('')).toBe('');
  });
});
