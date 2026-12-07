import { monthlyRateOf, simulateInvestment } from './investment';

describe('monthlyRateOf', () => {
  it('should convert the yearly rate to the equivalent monthly rate, not divide by 12', () => {
    expect(monthlyRateOf(12)).toBeCloseTo(0.9489, 4);
    expect(monthlyRateOf(0)).toBe(0);
  });
});

describe('simulateInvestment', () => {
  it('should only add the contributions when the rate is zero', () => {
    const result = simulateInvestment({ initial: 1000, monthly: 100, annualRate: 0, months: 12 });

    expect(result.balance).toBe(2200);
    expect(result.invested).toBe(2200);
    expect(result.interest).toBe(0);
  });

  it('should grow a single deposit by exactly the yearly rate in 12 months', () => {
    const result = simulateInvestment({ initial: 1000, monthly: 0, annualRate: 12, months: 12 });

    expect(result.balance).toBe(1120);
    expect(result.interest).toBe(120);
  });

  it('should match the future value of monthly deposits made at the end of each month', () => {
    // 1% ao mês, 12 aportes de R$ 100: 100 × (1,01¹² − 1) / 0,01 = 1.268,25
    const annualRate = (Math.pow(1.01, 12) - 1) * 100;

    const result = simulateInvestment({ initial: 0, monthly: 100, annualRate, months: 12 });

    expect(result.balance).toBe(1268.25);
    expect(result.invested).toBe(1200);
    expect(result.interest).toBe(68.25);
  });

  it('should report each full year and the last month', () => {
    const result = simulateInvestment({ initial: 0, monthly: 100, annualRate: 10, months: 30 });

    expect(result.points.map((point) => point.month)).toEqual([12, 24, 30]);
    expect(result.points[2].balance).toBe(result.balance);
  });
});
