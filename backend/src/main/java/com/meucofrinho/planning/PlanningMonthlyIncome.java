package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.MonthlyIncome;

/** A renda do mês como o planejamento a calcula, para o acerto do casal (D-204). */
@Component
class PlanningMonthlyIncome implements MonthlyIncome {

    private final IncomeRepository incomes;

    PlanningMonthlyIncome(IncomeRepository incomes) {
        this.incomes = incomes;
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal netIncome(UUID userId, YearMonth month) {
        return PlanningCalculator.incomeIn(incomes.findAllByUserId(userId), month);
    }
}
