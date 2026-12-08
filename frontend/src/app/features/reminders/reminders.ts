import { addDays, addMonths, today } from '../../core/ui/dates';
import { BillingCycle, closingDateOf, dueDateOf } from '../cards/billing-cycle';

/**
 * Lembretes no celular (D-201): notificações locais, agendadas no próprio aparelho, sem servidor.
 * Nenhum valor aparece na notificação: ela fica visível na tela de bloqueio.
 */
export interface ReminderSettings {
  /** Na véspera do fechamento de cada fatura. */
  closing: boolean;
  /** Três dias antes do vencimento de cada fatura. */
  due: boolean;
  /** Todo mês, no dia escolhido: guardar o que o planejamento separa para as metas. */
  savings: boolean;
  savingsDay: number;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  closing: false,
  due: false,
  savings: false,
  savingsDay: 5,
};

export interface ReminderCard extends BillingCycle {
  id: string;
  name: string;
}

export interface Reminder {
  id: number;
  title: string;
  body: string;
  at: Date;
  /** Tela aberta ao tocar na notificação. */
  route: string;
}

/** Hora dos avisos: cedo, mas não de madrugada. */
export const REMINDER_HOUR = 9;
/** Quantos dias à frente ficam agendados. O app reagenda toda vez que abre. */
export const HORIZON_DAYS = 62;
const DUE_DAYS_BEFORE = 3;

/** Os lembretes dos próximos dias, em ordem, com ids 1, 2, 3... (o app apaga os antigos antes). */
export function buildReminders(
  cards: ReminderCard[],
  settings: ReminderSettings,
  now: Date,
): Reminder[] {
  const reminders: Omit<Reminder, 'id'>[] = [];
  const firstMonth = addMonths(today(now).slice(0, 7), -1);
  const months = [0, 1, 2, 3].map((n) => addMonths(firstMonth, n));

  for (const card of cards) {
    for (const month of months) {
      if (settings.closing) {
        reminders.push({
          title: `Fatura do ${card.name} fecha amanhã`,
          body: 'O que você comprar a partir de amanhã fica para a fatura seguinte.',
          at: atReminderHour(addDays(closingDateOf(month, card), -1)),
          route: `/inicio/fatura/${card.id}`,
        });
      }
      if (settings.due) {
        const dueDate = dueDateOf(month, card);
        reminders.push({
          title: `Fatura do ${card.name} vence em ${DUE_DAYS_BEFORE} dias`,
          body: `Vencimento em ${dayAndMonth(dueDate)}. Confira o valor no app.`,
          at: atReminderHour(addDays(dueDate, -DUE_DAYS_BEFORE)),
          route: `/inicio/fatura/${card.id}`,
        });
      }
    }
  }
  if (settings.savings) {
    for (const month of months) {
      reminders.push({
        title: 'Dia de guardar',
        body: 'Separe o que você planejou guardar este mês para as suas metas.',
        at: atReminderHour(`${month}-${String(settings.savingsDay).padStart(2, '0')}`),
        route: '/planejar',
      });
    }
  }

  const limit = now.getTime() + HORIZON_DAYS * 86_400_000;
  return reminders
    .filter((reminder) => reminder.at.getTime() > now.getTime() && reminder.at.getTime() <= limit)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((reminder, index) => ({ ...reminder, id: index + 1 }));
}

/** Algum lembrete ligado? */
export function anyReminderOn(settings: ReminderSettings): boolean {
  return settings.closing || settings.due || settings.savings;
}

/** "2026-12-10" às 9h no fuso do aparelho. */
function atReminderHour(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, REMINDER_HOUR);
}

function dayAndMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}
