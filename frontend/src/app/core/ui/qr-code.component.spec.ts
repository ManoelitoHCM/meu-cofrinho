import { qrPath } from './qr-code.component';

describe('qrPath', () => {
  it('should draw one 1x1 square per dark module, at its column and row', () => {
    const modules = [
      [true, false],
      [false, true],
    ];

    expect(qrPath(modules)).toBe('M0 0h1v1h-1zM1 1h1v1h-1z');
  });

  it('should draw nothing for an all-light grid', () => {
    expect(qrPath([[false, false]])).toBe('');
  });
});
