import { addDays, addMonths, daysBetween, today } from './dates';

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

describe('addDays', () => {
  it('should cross months and years both ways', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('today', () => {
  it('should use the local date, not UTC', () => {
    expect(today(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
  });
});
