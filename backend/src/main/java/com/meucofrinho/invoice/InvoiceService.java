package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.card.Card;
import com.meucofrinho.card.CardService;
import com.meucofrinho.fixedexpense.FixedExpense;
import com.meucofrinho.fixedexpense.FixedExpenseService;
import com.meucofrinho.invoice.InvoiceResponse.Item;
import com.meucofrinho.invoice.InvoiceResponse.ItemType;
import com.meucofrinho.purchase.InstallmentQueries;
import com.meucofrinho.purchase.InstallmentQueries.InvoiceItem;
import com.meucofrinho.purchase.InstallmentQueries.MonthlyCardTotal;
import com.meucofrinho.shared.MoneyUtils;

@Service
@Transactional(readOnly = true)
class InvoiceService {

    private final CardService cardService;
    private final InstallmentQueries installmentQueries;
    private final FixedExpenseService fixedExpenseService;
    private final Clock clock;

    InvoiceService(CardService cardService, InstallmentQueries installmentQueries,
            FixedExpenseService fixedExpenseService, Clock clock) {
        this.cardService = cardService;
        this.installmentQueries = installmentQueries;
        this.fixedExpenseService = fixedExpenseService;
        this.clock = clock;
    }

    /** A fatura aberta hoje: a que recebe as compras feitas agora. */
    InvoiceResponse current(UUID userId, UUID cardId) {
        Card card = cardService.getById(userId, cardId);
        return build(userId, card, card.billingCycle().statementMonthFor(today()));
    }

    InvoiceResponse of(UUID userId, UUID cardId, YearMonth statementMonth) {
        return build(userId, cardService.getById(userId, cardId), statementMonth);
    }

    /** Projeção de todos os cartões e contas fixas do usuário, do mês atual em diante. */
    ProjectionResponse projection(UUID userId, int months) {
        YearMonth from = YearMonth.from(today());
        YearMonth to = from.plusMonths(months - 1L);

        List<Card> cards = cardService.listAll(userId);
        List<FixedExpense> expenses = fixedExpenseService.listAll(userId);

        List<MonthlyCardTotal> cardTotals = new ArrayList<>(installmentQueries.totalsByCardAndMonth(userId, from, to));
        cardTotals.addAll(fixedExpensesOnCards(cards, expenses, from, to));

        List<ProjectionCalculator.CardInfo> cardInfos = cards.stream()
                .map(card -> new ProjectionCalculator.CardInfo(card.getId(), card.getName(), card.getMonthlyBudget()))
                .toList();

        return ProjectionCalculator.calculate(from, months, cardInfos, cardTotals,
                fixedExpensesOffCards(expenses, from, to));
    }

    private InvoiceResponse build(UUID userId, Card card, YearMonth month) {
        BillingCycle cycle = card.billingCycle();
        YearMonth openMonth = cycle.statementMonthFor(today());

        List<Item> items = new ArrayList<>();
        installmentQueries.itemsOf(userId, card.getId(), month).stream()
                .map(InvoiceService::toItem)
                .forEach(items::add);
        fixedExpenseService.listAll(userId).stream()
                .filter(expense -> card.getId().equals(expense.getCardId()))
                .forEach(expense -> chargeDateInStatement(expense, cycle, month)
                        .ifPresent(date -> items.add(toItem(expense, date))));
        items.sort(Comparator.comparing(Item::date).thenComparing(Item::description));

        BigDecimal total = MoneyUtils.normalize(items.stream()
                .map(Item::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));

        BigDecimal used = installmentQueries.openAmountFrom(userId, card.getId(), openMonth);
        var limit = new InvoiceResponse.LimitStatus(card.getCreditLimit(), used,
                MoneyUtils.normalize(card.getCreditLimit().subtract(used)));

        return new InvoiceResponse(
                card.getId(),
                card.getName(),
                month.toString(),
                statusOf(month, openMonth),
                cycle.closingDateOf(month),
                cycle.dueDateOf(month),
                total,
                BudgetStatus.of(total, card.getMonthlyBudget()),
                limit,
                List.copyOf(items));
    }

    /**
     * Uma cobrança no mês C cai na fatura de C ou de C+1, conforme o dia do fechamento.
     * Por isso, para a fatura do mês M, olhamos as cobranças de M-1 e de M.
     */
    private static Optional<LocalDate> chargeDateInStatement(FixedExpense expense, BillingCycle cycle,
            YearMonth statementMonth) {
        for (YearMonth calendarMonth : List.of(statementMonth.minusMonths(1), statementMonth)) {
            if (expense.occursIn(calendarMonth)) {
                LocalDate chargeDate = expense.chargeDateIn(calendarMonth);
                if (cycle.statementMonthFor(chargeDate).equals(statementMonth)) {
                    return Optional.of(chargeDate);
                }
            }
        }
        return Optional.empty();
    }

    /** Contas pagas no cartão, convertidas em valores por cartão e mês de fatura. */
    private static List<MonthlyCardTotal> fixedExpensesOnCards(List<Card> cards, List<FixedExpense> expenses,
            YearMonth from, YearMonth to) {
        Map<UUID, BillingCycle> cycles = new HashMap<>();
        cards.forEach(card -> cycles.put(card.getId(), card.billingCycle()));

        List<MonthlyCardTotal> result = new ArrayList<>();
        for (FixedExpense expense : expenses) {
            BillingCycle cycle = expense.isChargedOnCard() ? cycles.get(expense.getCardId()) : null;
            if (cycle == null) {
                continue;
            }
            // Começa um mês antes: a cobrança de lá pode cair na primeira fatura do período.
            for (YearMonth month = from.minusMonths(1); !month.isAfter(to); month = month.plusMonths(1)) {
                if (expense.occursIn(month)) {
                    YearMonth statement = cycle.statementMonthFor(expense.chargeDateIn(month));
                    if (!statement.isBefore(from) && !statement.isAfter(to)) {
                        result.add(new MonthlyCardTotal(expense.getCardId(), statement, expense.getAmount()));
                    }
                }
            }
        }
        return result;
    }

    /** Contas pagas fora do cartão, somadas por mês do calendário. */
    private static Map<YearMonth, BigDecimal> fixedExpensesOffCards(List<FixedExpense> expenses,
            YearMonth from, YearMonth to) {
        Map<YearMonth, BigDecimal> result = new HashMap<>();
        for (FixedExpense expense : expenses) {
            if (expense.isChargedOnCard()) {
                continue;
            }
            for (YearMonth month = from; !month.isAfter(to); month = month.plusMonths(1)) {
                if (expense.occursIn(month)) {
                    result.merge(month, expense.getAmount(), BigDecimal::add);
                }
            }
        }
        return result;
    }

    private static InvoiceStatus statusOf(YearMonth month, YearMonth openMonth) {
        if (month.isBefore(openMonth)) {
            return InvoiceStatus.CLOSED;
        }
        return month.equals(openMonth) ? InvoiceStatus.OPEN : InvoiceStatus.FUTURE;
    }

    private static Item toItem(InvoiceItem item) {
        return new Item(ItemType.PURCHASE, item.purchaseId(), item.description(), item.categoryId(),
                item.purchaseDate(), item.installmentNumber(), item.installmentCount(), item.amount());
    }

    private static Item toItem(FixedExpense expense, LocalDate chargeDate) {
        return new Item(ItemType.FIXED_EXPENSE, expense.getId(), expense.getName(), expense.getCategoryId(),
                chargeDate, null, null, expense.getAmount());
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
