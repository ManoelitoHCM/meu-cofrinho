import { FormControl } from '@angular/forms';

import { maxUtf8Bytes } from './validators';

describe('maxUtf8Bytes', () => {
  const validate = (value: unknown) => maxUtf8Bytes(4)(new FormControl(value));

  it('should count bytes, not characters', () => {
    expect(validate('abcd')).toBeNull();
    expect(validate('ação')).toEqual({ maxUtf8Bytes: { max: 4, actual: 6 } });
    // Emoji: 4 bytes cada.
    expect(validate('💰')).toBeNull();
    expect(validate('💰a')).toEqual({ maxUtf8Bytes: { max: 4, actual: 5 } });
  });

  it('should leave empty values to the required validator', () => {
    expect(validate(null)).toBeNull();
    expect(validate('')).toBeNull();
  });
});
