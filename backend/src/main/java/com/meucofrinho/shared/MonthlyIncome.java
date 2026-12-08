package com.meucofrinho.shared;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.UUID;

/**
 * A renda líquida de uma pessoa num mês, para o acerto do casal dividido pela renda (D-204).
 * O módulo planning implementa; o couple usa por esta interface porque não pode depender do
 * planning (o planning já depende do travel, que depende do couple).
 */
public interface MonthlyIncome {

    /** Zero quando não há renda cadastrada para o mês. */
    BigDecimal netIncome(UUID userId, YearMonth month);
}
