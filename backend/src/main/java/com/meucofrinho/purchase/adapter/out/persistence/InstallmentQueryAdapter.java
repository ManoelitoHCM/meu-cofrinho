package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.purchase.InstallmentQueries;
import com.meucofrinho.shared.MoneyUtils;

/** Implementa a API pública de leitura com consultas JPQL; converte o dia 1 do mês em YearMonth. */
@Component
@Transactional(readOnly = true)
class InstallmentQueryAdapter implements InstallmentQueries {

    private final InstallmentJpaRepository repository;

    InstallmentQueryAdapter(InstallmentJpaRepository repository) {
        this.repository = repository;
    }

    @Override
    public List<MonthlyCardTotal> totalsByCardAndMonth(UUID userId, YearMonth from, YearMonth to) {
        return repository.sumByCardAndMonth(userId, from.atDay(1), to.atDay(1)).stream()
                .map(row -> new MonthlyCardTotal(row.cardId(), YearMonth.from(row.statementMonth()),
                        MoneyUtils.normalize(row.total())))
                .toList();
    }

    @Override
    public List<InvoiceItem> itemsOf(UUID userId, UUID cardId, YearMonth statementMonth) {
        return repository.findItems(userId, cardId, statementMonth.atDay(1)).stream()
                .map(row -> new InvoiceItem(row.purchaseId(), row.description(), row.categoryId(),
                        row.purchaseDate(), row.installmentNumber(), row.installmentCount(), row.amount()))
                .toList();
    }

    @Override
    public BigDecimal openAmountFrom(UUID userId, UUID cardId, YearMonth statementMonth) {
        BigDecimal sum = repository.sumFrom(userId, cardId, statementMonth.atDay(1));
        return sum == null ? MoneyUtils.normalize(BigDecimal.ZERO) : MoneyUtils.normalize(sum);
    }
}
