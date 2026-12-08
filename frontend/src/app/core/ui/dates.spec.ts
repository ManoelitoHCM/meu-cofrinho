import { addMonths, daysBetween } from './dates';

describe('addMonths', () => {
  it('should cross the year in both directions', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-03', 12)).toBe('2027-03');
  });
});

describe('daysBetween', () => {
  it('should count calendar days across months and years', () => {
    expect(daysBetween('2026-12-07', '2026-12-07')).toBe(0);
    expect(daysBetween('2026-12-07', '2027-01-10')).toBe(34);
    expect(daysBetween('2027-02-27', '2027-03-01')).toBe(2);
    expect(daysBetween('2027-01-10', '2026-12-07')).toBe(-34);
  });
});
