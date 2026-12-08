package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Objects;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.DateBounds;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Dinheiro que entra: salário, 13º, renda extra. Mesmo formato das contas fixas (D-160):
 * mensal ou anual, com início e fim opcional ("freela até junho"). O valor pode ser o
 * líquido ou o salário bruto de CLT, do qual o app calcula o salário do mês, o 13º e as
 * férias (D-170, D-172).
 */
@Entity
@Table(name = "incomes")
class Income {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "income_type", nullable = false, length = 20)
    private IncomeType type;

    /** Só nas férias: dias de descanso e dias vendidos (abono). */
    private Integer vacationDays;

    private Integer soldVacationDays;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private IncomeFrequency frequency;

    private Integer paymentMonth;

    /** YearMonth não tem tipo no banco: guardamos o dia 1 do mês. */
    @Column(nullable = false)
    private LocalDate startMonth;

    private LocalDate endMonth;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected Income() {
    }

    Income(UUID userId, IncomeRequest request) {
        this.userId = userId;
        apply(request);
    }

    void update(IncomeRequest request) {
        apply(request);
    }

    private void apply(IncomeRequest request) {
        DateBounds.requireValid(request.startMonth(), "Mês inicial inválido.");
        DateBounds.requireValid(request.endMonth(), "Mês final inválido.");
        if (request.frequency() == IncomeFrequency.YEARLY && request.paymentMonth() == null) {
            throw new BusinessRuleException("Renda anual precisa do mês em que entra.");
        }
        if (request.endMonth() != null && request.endMonth().isBefore(request.startMonth())) {
            throw new BusinessRuleException("O mês final não pode ser antes do mês inicial.");
        }
        // Apps instalados antes da D-170 não mandam o campo: para eles, o valor é o líquido.
        IncomeType type = request.type() == null ? IncomeType.NET : request.type();
        if (type == IncomeType.GROSS_SALARY && request.frequency() != IncomeFrequency.MONTHLY) {
            throw new BusinessRuleException(
                    "Salário bruto é renda mensal. Para o 13º e as férias, escolha o tipo de cada um.");
        }
        if (type.isYearlyOnly() && request.frequency() != IncomeFrequency.YEARLY) {
            throw new BusinessRuleException("13º e férias são renda anual: informe o mês em que entram.");
        }
        if (type == IncomeType.VACATION) {
            SalaryCalculator.checkVacationDays(request.vacationDays(), request.soldVacationDays());
        }

        this.name = request.name().trim();
        this.amount = MoneyUtils.normalize(request.amount());
        this.type = type;
        boolean vacation = type == IncomeType.VACATION;
        this.vacationDays = vacation ? request.vacationDays() : null;
        this.soldVacationDays = vacation ? Objects.requireNonNullElse(request.soldVacationDays(), 0) : null;
        this.frequency = request.frequency();
        this.paymentMonth = request.frequency() == IncomeFrequency.YEARLY ? request.paymentMonth() : null;
        this.startMonth = request.startMonth().atDay(1);
        this.endMonth = request.endMonth() == null ? null : request.endMonth().atDay(1);
    }

    /** A renda entra neste mês do calendário? */
    boolean occursIn(YearMonth month) {
        if (month.isBefore(getStartMonth())) {
            return false;
        }
        if (endMonth != null && month.isAfter(getEndMonth())) {
            return false;
        }
        return frequency == IncomeFrequency.MONTHLY || month.getMonthValue() == paymentMonth;
    }

    /** A conta a partir do salário bruto; null quando a renda já foi informada pelo líquido. */
    IncomeEstimate getEstimate() {
        return type == IncomeType.NET ? null : SalaryCalculator.estimate(type, amount, vacationDays, soldVacationDays);
    }

    /** O que entra de fato: é esse valor que conta na sobra do mês. */
    BigDecimal getNetAmount() {
        IncomeEstimate estimate = getEstimate();
        return estimate == null ? amount : estimate.netAmount();
    }

    UUID getId() {
        return id;
    }

    String getName() {
        return name;
    }

    BigDecimal getAmount() {
        return amount;
    }

    IncomeType getType() {
        return type;
    }

    Integer getVacationDays() {
        return vacationDays;
    }

    Integer getSoldVacationDays() {
        return soldVacationDays;
    }

    IncomeFrequency getFrequency() {
        return frequency;
    }

    Integer getPaymentMonth() {
        return paymentMonth;
    }

    YearMonth getStartMonth() {
        return YearMonth.from(startMonth);
    }

    YearMonth getEndMonth() {
        return endMonth == null ? null : YearMonth.from(endMonth);
    }
}
