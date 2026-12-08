import {
  DEFAULT_REMINDER_SETTINGS,
  ReminderCard,
  ReminderSettings,
  buildReminders,
} from './reminders';

// Vence dia 10 e fecha 7 dias antes: fecha dia 3 de todo mês.
const NUBANK: ReminderCard = { id: 'nu', name: 'Nubank', dueDay: 10, closingDaysBeforeDue: 7 };
const NOW = new Date(2026, 11, 7, 12, 0);

function settings(overrides: Partial<ReminderSettings>): ReminderSettings {
  return { ...DEFAULT_REMINDER_SETTINGS, ...overrides };
}

const at = (month: number, day: number, year = 2027) => new Date(year, month - 1, day, 9);

describe('buildReminders', () => {
  it('should schedule nothing with every reminder off', () => {
    expect(buildReminders([NUBANK], DEFAULT_REMINDER_SETTINGS, NOW)).toEqual([]);
  });

  it('should warn on the day before each closing, only in the future', () => {
    const reminders = buildReminders([NUBANK], settings({ closing: true }), NOW);

    expect(reminders.map((r) => r.at)).toEqual([at(1, 2), at(2, 2)]);
    expect(reminders[0]).toMatchObject({
      id: 1,
      title: 'Fatura do Nubank fecha amanhã',
      route: '/inicio/fatura/nu',
    });
  });

  it('should warn three days before each due date', () => {
    const reminders = buildReminders([NUBANK], settings({ due: true }), NOW);

    // O de 7/12 (vencimento em 10/12) já passou às 12h; o de 7/02 está no limite de 62 dias.
    expect(reminders.map((r) => r.at)).toEqual([at(1, 7), at(2, 7)]);
    expect(reminders[0].title).toBe('Fatura do Nubank vence em 3 dias');
    expect(reminders[0].body).toBe('Vencimento em 10/01. Confira o valor no app.');
  });

  it('should include a reminder later today', () => {
    const morning = new Date(2026, 11, 7, 8, 0);

    const reminders = buildReminders([NUBANK], settings({ due: true }), morning);

    expect(reminders[0].at).toEqual(at(12, 7, 2026));
  });

  it('should remind to save on the chosen day of each month', () => {
    const reminders = buildReminders([], settings({ savings: true, savingsDay: 20 }), NOW);

    expect(reminders.map((r) => r.at)).toEqual([at(12, 20, 2026), at(1, 20)]);
    expect(reminders[0]).toMatchObject({ title: 'Dia de guardar', route: '/planejar' });
  });

  it('should sort every reminder by date and number them', () => {
    const all = settings({ closing: true, due: true, savings: true });

    const reminders = buildReminders([NUBANK], all, NOW);

    expect(reminders.map((r) => r.at)).toEqual([
      at(1, 2),
      at(1, 5),
      at(1, 7),
      at(2, 2),
      at(2, 5),
      at(2, 7),
    ]);
    expect(reminders.map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('should never show amounts on the lock screen', () => {
    const all = settings({ closing: true, due: true, savings: true });

    const texts = buildReminders([NUBANK], all, NOW).flatMap((r) => [r.title, r.body]);

    expect(texts.some((text) => text.includes('R$'))).toBe(false);
  });
});
