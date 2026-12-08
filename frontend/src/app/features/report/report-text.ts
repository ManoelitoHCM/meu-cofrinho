import { MonthlyReportResponse } from '../../core/api/generated/models';
import { addMonths } from '../../core/ui/dates';
import { SITE_URL } from '../../core/ui/page-title.strategy';

/**
 * Textos do fechamento do mês (D-202) e o resumo para o WhatsApp (D-195). O resumo leva só
 * totais, nunca a lista de compras: ele sai do app e passa pelos servidores do WhatsApp.
 */

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

/** Quantas categorias vão no resumo. */
const TOP_CATEGORIES = 3;

/** "R$ 1.234,56" com espaço comum (o Intl usa um espaço que não quebra, ruim em mensagem). */
export function money(value: number): string {
  return currency.format(value).replace(/ /g, ' ');
}

/** "2026-11" → "novembro". */
export function monthOf(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return monthName.format(new Date(Date.UTC(year, monthNumber - 1, 15)));
}

/** "R$ 400,00 a mais que outubro", "R$ 50,00 a menos que outubro" ou "o mesmo que outubro". */
export function comparison(current: number, previous: number, month: string): string {
  const previousMonth = monthOf(addMonths(month, -1));
  const difference = Math.round((current - previous) * 100) / 100;
  if (difference === 0) {
    return `o mesmo que ${previousMonth}`;
  }
  const direction = difference > 0 ? 'a mais' : 'a menos';
  return `${money(Math.abs(difference))} ${direction} que ${previousMonth}`;
}

/** O resumo do mês, com o negrito do WhatsApp (*assim*). */
export function reportText(report: MonthlyReportResponse): string {
  const lines = [
    `*Meu Cofrinho · fechamento de ${monthOf(report.month)}*`,
    '',
    `Gastos do mês: *${money(report.total)}* (${comparison(report.total, report.previousTotal, report.month)})`,
  ];
  if (report.cards.length > 0) {
    lines.push('', 'Cartões:');
    for (const card of report.cards) {
      const budget =
        card.budget === null || card.budget === undefined
          ? ''
          : ` de ${money(card.budget)}${card.overBudget ? ' (passou do teto)' : ''}`;
      lines.push(`• ${card.cardName}: ${money(card.total)}${budget}`);
    }
  }
  if (report.otherFixedExpenses > 0) {
    lines.push(`Contas fora do cartão: ${money(report.otherFixedExpenses)}`);
  }
  const top = report.categories.filter((category) => category.total > 0).slice(0, TOP_CATEGORIES);
  if (top.length > 0) {
    lines.push('', 'Maiores categorias:');
    for (const category of top) {
      lines.push(`• ${category.categoryName}: ${money(category.total)}`);
    }
  }
  lines.push('');
  if (report.saved > 0) {
    lines.push(`Guardado nas metas: ${money(report.saved)}`);
  }
  lines.push(
    `${capitalize(monthOf(report.nextMonth.month))} já tem ${money(report.nextMonth.total)} comprometidos.`,
  );
  // Quem recebe a mensagem conhece o app por ela (MARKETING.md › Canais): a frase do app e o link do site.
  lines.push('', `Saiba se cabe antes de passar o cartão: ${SITE_URL}`);
  return lines.join('\n');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
