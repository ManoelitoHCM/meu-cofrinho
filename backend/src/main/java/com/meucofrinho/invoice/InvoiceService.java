package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.card.Card;
import com.meucofrinho.card.CardService;
import com.meucofrinho.purchase.InstallmentQueries;
import com.meucofrinho.purchase.InstallmentQueries.InvoiceItem;
import com.meucofrinho.shared.MoneyUtils;

@Service
@Transactional(readOnly = true)
class InvoiceService {

    private final CardService cardService;
    private final InstallmentQueries installmentQueries;
    private final Clock clock;

    InvoiceService(CardService cardService, InstallmentQueries installmentQueries, Clock clock) {
        this.cardService = cardService;
        this.installmentQueries = installmentQueries;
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

    /** Projeção de todos os cartões do usuário, do mês atual em diante. */
    ProjectionResponse projection(UUID userId, int months) {
        YearMonth from = YearMonth.from(today());
        List<ProjectionCalculator.CardInfo> cards = cardService.listAll(userId).stream()
                .map(card -> new ProjectionCalculator.CardInfo(card.getId(), card.getName(), card.getMonthlyBudget()))
                .toList();
        var totals = installmentQueries.totalsByCardAndMonth(userId, from, from.plusMonths(months - 1L));
        return ProjectionCalculator.calculate(from, months, cards, totals);
    }

    private InvoiceResponse build(UUID userId, Card card, YearMonth month) {
        BillingCycle cycle = card.billingCycle();
        YearMonth openMonth = cycle.statementMonthFor(today());

        List<InvoiceItem> items = installmentQueries.itemsOf(userId, card.getId(), month);
        BigDecimal total = MoneyUtils.normalize(items.stream()
                .map(InvoiceItem::amount)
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
                items.stream().map(InvoiceService::toItem).toList());
    }

    private static InvoiceStatus statusOf(YearMonth month, YearMonth openMonth) {
        if (month.isBefore(openMonth)) {
            return InvoiceStatus.CLOSED;
        }
        return month.equals(openMonth) ? InvoiceStatus.OPEN : InvoiceStatus.FUTURE;
    }

    private static InvoiceResponse.Item toItem(InvoiceItem item) {
        return new InvoiceResponse.Item(item.purchaseId(), item.description(), item.categoryId(),
                item.purchaseDate(), item.installmentNumber(), item.installmentCount(), item.amount());
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
