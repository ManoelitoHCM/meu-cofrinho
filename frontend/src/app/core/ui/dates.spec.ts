import { addMonths } from './dates';

describe('addMonths', () => {
  it('should cross the year in both directions', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-03', 12)).toBe('2027-03');
  });
});
