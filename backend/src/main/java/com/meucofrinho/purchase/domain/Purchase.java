package com.meucofrinho.purchase.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.DateBounds;
import com.meucofrinho.shared.MoneyUtils;

/**
 * Compra no cartão e suas parcelas. É a raiz do agregado: as parcelas só mudam através dela,
 * e toda mudança nos dados regenera as parcelas, então elas nunca ficam inconsistentes.
 */
public final class Purchase {

    public static final int MAX_INSTALLMENTS = 24;
    private static final BigDecimal ONE_CENT = new BigDecimal("0.01");

    private final UUID id;
    private final UUID userId;
    private final String idempotencyKey;
    private UUID cardId;
    private UUID categoryId;
    private String description;
    private BigDecimal totalAmount;
    private LocalDate purchaseDate;
    private List<Installment> installments;

    private Purchase(UUID id, UUID userId, String idempotencyKey) {
        this.id = id;
        this.userId = userId;
        this.idempotencyKey = idempotencyKey;
    }

    /** Compra nova: o id é null até ser gravada. */
    public static Purchase create(UUID userId, PurchaseDetails details, BillingCycle cycle, String idempotencyKey) {
        Purchase purchase = new Purchase(null, userId, idempotencyKey);
        purchase.apply(details, cycle);
        return purchase;
    }

    /** Reconstrói uma compra já gravada, sem recalcular nada. Usado só pela persistência. */
    public static Purchase restore(UUID id, UUID userId, String idempotencyKey, UUID cardId, UUID categoryId,
            String description, BigDecimal totalAmount, LocalDate purchaseDate, List<Installment> installments) {
        Purchase purchase = new Purchase(id, userId, idempotencyKey);
        purchase.cardId = cardId;
        purchase.categoryId = categoryId;
        purchase.description = description;
        purchase.totalAmount = totalAmount;
        purchase.purchaseDate = purchaseDate;
        purchase.installments = List.copyOf(installments);
        return purchase;
    }

    public void update(PurchaseDetails details, BillingCycle cycle) {
        apply(details, cycle);
    }

    /**
     * O ciclo do cartão mudou: refaz em que fatura cai cada parcela. Valores e quantidade de parcelas
     * não mudam, só os meses.
     */
    public void recalculateInstallments(BillingCycle cycle) {
        this.installments = buildInstallments(totalAmount, installments.size(), cycle.statementMonthFor(purchaseDate));
    }

    private void apply(PurchaseDetails details, BillingCycle cycle) {
        DateBounds.requireValid(details.purchaseDate(), "Data da compra inválida.");
        int count = details.installmentCount();
        if (count < 1 || count > MAX_INSTALLMENTS) {
            throw new BusinessRuleException("A compra deve ter de 1 a " + MAX_INSTALLMENTS + " parcelas.");
        }

        BigDecimal total = MoneyUtils.normalize(details.totalAmount());
        if (total.compareTo(ONE_CENT.multiply(BigDecimal.valueOf(count))) < 0) {
            throw new BusinessRuleException("O valor é baixo demais para esse número de parcelas.");
        }

        this.cardId = details.cardId();
        this.categoryId = details.categoryId();
        this.description = details.description().trim();
        this.totalAmount = total;
        this.purchaseDate = details.purchaseDate();
        this.installments = buildInstallments(total, count, cycle.statementMonthFor(details.purchaseDate()));
    }

    /** A 1ª parcela cai na fatura do mês da compra (pelo ciclo); cada parcela seguinte, um mês depois. */
    private static List<Installment> buildInstallments(BigDecimal total, int count, YearMonth firstMonth) {
        List<BigDecimal> amounts = InstallmentCalculator.split(total, count);
        List<Installment> result = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            result.add(new Installment(i + 1, amounts.get(i), firstMonth.plusMonths(i)));
        }
        return List.copyOf(result);
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public UUID getCardId() {
        return cardId;
    }

    public UUID getCategoryId() {
        return categoryId;
    }

    public String getDescription() {
        return description;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public LocalDate getPurchaseDate() {
        return purchaseDate;
    }

    public List<Installment> getInstallments() {
        return installments;
    }

    public int getInstallmentCount() {
        return installments.size();
    }
}
