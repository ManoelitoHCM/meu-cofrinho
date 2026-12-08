package com.meucofrinho.fixedexpense;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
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
 * Conta que se repete. O período (início e fim opcional) cobre casos como "IPVA em 3x":
 * mensal de janeiro a março.
 */
@Entity
@Table(name = "fixed_expenses")
public class FixedExpense {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private int dueDay;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Frequency frequency;

    private Integer dueMonth;

    /** YearMonth não tem tipo no banco: guardamos o dia 1 do mês. */
    @Column(nullable = false)
    private LocalDate startMonth;

    private LocalDate endMonth;

    private UUID cardId;

    private UUID categoryId;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected FixedExpense() {
    }

    FixedExpense(UUID userId, FixedExpenseRequest request) {
        this.userId = userId;
        apply(request);
    }

    void update(FixedExpenseRequest request) {
        apply(request);
    }

    private void apply(FixedExpenseRequest request) {
        DateBounds.requireValid(request.startMonth(), "Mês inicial inválido.");
        DateBounds.requireValid(request.endMonth(), "Mês final inválido.");
        if (request.frequency() == Frequency.YEARLY && request.dueMonth() == null) {
            throw new BusinessRuleException("Conta anual precisa do mês de vencimento.");
        }
        if (request.endMonth() != null && request.endMonth().isBefore(request.startMonth())) {
            throw new BusinessRuleException("O mês final não pode ser antes do mês inicial.");
        }

        this.name = request.name().trim();
        this.amount = MoneyUtils.normalize(request.amount());
        this.dueDay = request.dueDay();
        this.frequency = request.frequency();
        this.dueMonth = request.frequency() == Frequency.YEARLY ? request.dueMonth() : null;
        this.startMonth = request.startMonth().atDay(1);
        this.endMonth = request.endMonth() == null ? null : request.endMonth().atDay(1);
        this.cardId = request.cardId();
        this.categoryId = request.categoryId();
    }

    /** A conta é cobrada neste mês do calendário? */
    public boolean occursIn(YearMonth month) {
        if (month.isBefore(getStartMonth())) {
            return false;
        }
        if (endMonth != null && month.isAfter(getEndMonth())) {
            return false;
        }
        return frequency == Frequency.MONTHLY || month.getMonthValue() == dueMonth;
    }

    /** Dia da cobrança no mês; dia 31 em fevereiro vira o último dia. */
    public LocalDate chargeDateIn(YearMonth month) {
        return month.atDay(Math.min(dueDay, month.lengthOfMonth()));
    }

    public boolean isChargedOnCard() {
        return cardId != null;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public int getDueDay() {
        return dueDay;
    }

    public Frequency getFrequency() {
        return frequency;
    }

    public Integer getDueMonth() {
        return dueMonth;
    }

    public YearMonth getStartMonth() {
        return YearMonth.from(startMonth);
    }

    public YearMonth getEndMonth() {
        return endMonth == null ? null : YearMonth.from(endMonth);
    }

    public UUID getCardId() {
        return cardId;
    }

    public UUID getCategoryId() {
        return categoryId;
    }
}
