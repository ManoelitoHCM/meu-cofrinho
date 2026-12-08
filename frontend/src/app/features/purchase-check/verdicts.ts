import { MonthStatus, Verdict } from './purchase-check';

/** Título, cor e ícone de cada resultado, no "Cabe no cartão?" do app e no simulador público. */
export const VERDICTS: Record<Verdict, { title: string; color: string; icon: string }> = {
  fits: { title: 'Cabe', color: 'success', icon: 'checkmark-circle-outline' },
  tight: { title: 'Cabe, mas aperta', color: 'warning', icon: 'alert-circle-outline' },
  doesNotFit: { title: 'Não cabe', color: 'danger', icon: 'close-circle-outline' },
};

/** Cor da fatura de cada mês na lista. */
export const STATUS_COLORS: Record<MonthStatus, string> = {
  ok: 'medium',
  overBudget: 'warning',
  eatsSavings: 'warning',
  short: 'danger',
};
