package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;

import org.hibernate.annotations.UpdateTimestamp;

import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Quanto a pessoa tinha na conta no começo de um mês (D-233). Dali em diante, o planejamento soma o que
 * sobra de cada mês. Um saldo por pessoa, então a chave é o próprio id do usuário.
 */
@Entity
@Table(name = "opening_balances")
class OpeningBalance {

    @Id
    private UUID userId;

    /** Negativo = conta no cheque especial. */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    /** YearMonth não tem tipo no banco: guardamos o dia 1 do mês. */
    @Column(nullable = false)
    private LocalDate balanceMonth;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected OpeningBalance() {
    }

    OpeningBalance(UUID userId, BigDecimal amount, YearMonth month) {
        this.userId = userId;
        update(amount, month);
    }

    void update(BigDecimal amount, YearMonth month) {
        this.amount = MoneyUtils.normalize(amount);
        this.balanceMonth = month.atDay(1);
    }

    BigDecimal getAmount() {
        return amount;
    }

    YearMonth getMonth() {
        return YearMonth.from(balanceMonth);
    }
}
