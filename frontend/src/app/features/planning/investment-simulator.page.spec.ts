import { SimulatorFormValue, toInvestmentInput } from './investment-simulator.page';

const base: SimulatorFormValue = { initial: '1.000,00', monthly: '500,00', annualRate: '10,5', years: 10 };

describe('toInvestmentInput', () => {
  it('should read money masks, a decimal comma in the rate and years as months', () => {
    expect(toInvestmentInput(base)).toEqual({ initial: 1000, monthly: 500, annualRate: 10.5, months: 120 });
  });

  it('should treat empty money fields as zero', () => {
    expect(toInvestmentInput({ ...base, initial: null, monthly: '' })).toMatchObject({ initial: 0, monthly: 0 });
  });

  it('should accept a zero rate but not an empty or out of range one', () => {
    expect(toInvestmentInput({ ...base, annualRate: '0' })?.annualRate).toBe(0);
    expect(toInvestmentInput({ ...base, annualRate: '' })).toBeNull();
    expect(toInvestmentInput({ ...base, annualRate: '101' })).toBeNull();
    expect(toInvestmentInput({ ...base, annualRate: 'abc' })).toBeNull();
  });

  it('should require whole years from 1 to 50', () => {
    expect(toInvestmentInput({ ...base, years: 0 })).toBeNull();
    expect(toInvestmentInput({ ...base, years: '1.5' })).toBeNull();
    expect(toInvestmentInput({ ...base, years: 51 })).toBeNull();
    expect(toInvestmentInput({ ...base, years: '50' })?.months).toBe(600);
  });
});
