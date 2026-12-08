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
import com.meucofrinho.invoice.CategoryTotalsResponse.CategoryTotal;
import com.meucofrinho.invoice.InvoiceResponse.Item;
import com.meucofrinho.invoice.InvoiceResponse.ItemType;
import com.meucofrinho.purchase.InstallmentQueries;
import com.meucofrinho.purchase.InstallmentQueries.InvoiceItem;
import com.meucofrinho.purchase.InstallmentQueries.MonthlyCardTotal;
import com.meucofrinho.shared.DateBounds;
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
        DateBounds.requireValid(statementMonth, "Mês da fatura inválido.");
        return build(userId, cardService.getById(userId, cardId), statementMonth);
    }

    /** Projeção de todos os cartões e contas fixas do usuário, do mês atual em diante. */
    ProjectionResponse projection(UUID userId, int months) {
        return projection(userId, YearMonth.from(today()), months);
    }

    /** Os mesmos números a partir de qualquer mês: o fechamento do mês olha para trás (D-202). */
    ProjectionResponse projection(UUID userId, YearMonth from, int months) {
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

    /**
     * Total de cada categoria nas faturas vigentes: a fatura aberta de cada cartão, mais as contas
     * fixas pagas fora do cartão no mês atual. É o "mês atual" de cada cartão, que pode ser
     * diferente entre cartões (um já fechou a fatura do mês, outro ainda não).
     */
    CategoryTotalsResponse currentCategoryTotals(UUID userId) {
        List<FixedExpense> expenses = fixedExpenseService.listAll(userId);

        List<Item> items = new ArrayList<>();
        for (Card card : cardService.listAll(userId)) {
            items.addAll(itemsOf(userId, card, card.billingCycle().statementMonthFor(today()), expenses));
        }
        items.addAll(offCardItems(expenses, YearMonth.from(today())));
        return new CategoryTotalsResponse(sum(items), byCategory(items));
    }

    /**
     * Total de cada categoria num mês: a fatura que fecha no mês em cada cartão e as contas pagas fora
     * do cartão no mês. São os lançamentos que a projeção soma para aquele mês (D-202).
     */
    List<CategoryTotal> categoryTotalsOf(UUID userId, YearMonth month) {
        List<FixedExpense> expenses = fixedExpenseService.listAll(userId);
        List<Item> items = new ArrayList<>();
        for (Card card : cardService.listAll(userId)) {
            items.addAll(itemsOf(userId, card, month, expenses));
        }
        items.addAll(offCardItems(expenses, month));
        return byCategory(items);
    }

    /** Contas pagas fora do cartão (boleto, débito) que vencem no mês. */
    private static List<Item> offCardItems(List<FixedExpense> expenses, YearMonth month) {
        return expenses.stream()
                .filter(expense -> !expense.isChargedOnCard() && expense.occursIn(month))
                .map(expense -> toItem(expense, expense.chargeDateIn(month)))
                .toList();
    }

    /** Soma por categoria, do maior total para o menor. */
    private static List<CategoryTotal> byCategory(List<Item> items) {
        // HashMap aceita chave null: é o grupo "sem categoria".
        Map<UUID, BigDecimal> totals = new HashMap<>();
        Map<UUID, Integer> counts = new HashMap<>();
        for (Item item : items) {
            totals.merge(item.categoryId(), item.amount(), BigDecimal::add);
            counts.merge(item.categoryId(), 1, Integer::sum);
        }
        return totals.entrySet().stream()
                .map(entry -> new CategoryTotal(entry.getKey(), MoneyUtils.normalize(entry.getValue()),
                        counts.get(entry.getKey())))
                .sorted(Comparator.comparing(CategoryTotal::total).reversed())
                .toList();
    }

    private InvoiceResponse build(UUID userId, Card card, YearMonth month) {
        BillingCycle cycle = card.billingCycle();
        YearMonth openMonth = cycle.statementMonthFor(today());

        List<FixedExpense> expenses = fixedExpenseService.listAll(userId);
        List<Item> items = itemsOf(userId, card, month, expenses);
        BigDecimal total = sum(items);

        BigDecimal used = MoneyUtils.normalize(installmentQueries.openAmountFrom(userId, card.getId(), openMonth)
                .add(fixedExpensesAlreadyCharged(card, openMonth, expenses)));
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

    /** Compras e contas fixas do cartão que caem na fatura do mês, por data. */
    private List<Item> itemsOf(UUID userId, Card card, YearMonth month, List<FixedExpense> expenses) {
        BillingCycle cycle = card.billingCycle();
        List<Item> items = new ArrayList<>();
        installmentQueries.itemsOf(userId, card.getId(), month).stream()
                .map(InvoiceService::toItem)
                .forEach(items::add);
        expenses.stream()
                .filter(expense -> card.getId().equals(expense.getCardId()))
                .forEach(expense -> chargeDateInStatement(expense, cycle, month)
                        .ifPresent(date -> items.add(toItem(expense, date))));
        items.sort(Comparator.comparing(Item::date).thenComparing(Item::description));
        return items;
    }

    private static BigDecimal sum(List<Item> items) {
        return MoneyUtils.normalize(items.stream()
                .map(Item::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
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

    /**
     * Contas fixas da fatura aberta que já foram cobradas (data até hoje): ocupam o limite, como as parcelas.
     * As de faturas futuras ainda não passaram no cartão e não ocupam (D-181).
     */
    private BigDecimal fixedExpensesAlreadyCharged(Card card, YearMonth openMonth, List<FixedExpense> expenses) {
        BillingCycle cycle = card.billingCycle();
        LocalDate today = today();
        return expenses.stream()
                .filter(expense -> card.getId().equals(expense.getCardId()))
                .map(expense -> chargeDateInStatement(expense, cycle, openMonth)
                        .filter(date -> !date.isAfter(today))
                        .map(date -> expense.getAmount())
                        .orElse(BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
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
