package com.meucofrinho.purchase.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.shared.BusinessRuleException;

class PurchaseTest {

    private static final UUID USER = UUID.randomUUID();
    private static final UUID CARD = UUID.randomUUID();
    private static final BillingCycle CLOSES_ON_DAY_10 = new BillingCycle(10, 17);

    @Test
    void shouldCreateInstallmentsInConsecutiveMonths() {
        Purchase purchase = Purchase.create(USER, details("1000.00", 3, LocalDate.of(2027, 11, 20)),
                CLOSES_ON_DAY_10, null);

        assertThat(purchase.getInstallments())
                .extracting(Installment::number, Installment::statementMonth)
                .containsExactly(
                        tuple(1, YearMonth.of(2027, 12)),
                        tuple(2, YearMonth.of(2028, 1)),
                        tuple(3, YearMonth.of(2028, 2)));
    }

    @Test
    void shouldRegenerateInstallmentsOnUpdate() {
        Purchase purchase = Purchase.create(USER, details("1000.00", 3, LocalDate.of(2027, 3, 1)),
                CLOSES_ON_DAY_10, null);

        purchase.update(details("1000.00", 2, LocalDate.of(2027, 3, 15)), CLOSES_ON_DAY_10);

        assertThat(purchase.getInstallmentCount()).isEqualTo(2);
        assertThat(purchase.getInstallments().getFirst().statementMonth()).isEqualTo(YearMonth.of(2027, 4));
        assertThat(purchase.getInstallments().getFirst().amount()).isEqualByComparingTo("500.00");
    }

    @Test
    void shouldRejectMoreThanMaxInstallments() {
        assertThatThrownBy(() -> Purchase.create(USER, details("1000.00", 25, LocalDate.of(2027, 3, 1)),
                CLOSES_ON_DAY_10, null))
                .isInstanceOf(BusinessRuleException.class);
    }

    /** R$ 0,05 em 10x daria parcelas de zero centavo. */
    @Test
    void shouldRejectAmountTooLowForInstallments() {
        assertThatThrownBy(() -> Purchase.create(USER, details("0.05", 10, LocalDate.of(2027, 3, 1)),
                CLOSES_ON_DAY_10, null))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("baixo demais");
    }

    @Test
    void shouldNormalizeAmountAndTrimDescription() {
        Purchase purchase = Purchase.create(USER,
                new PurchaseDetails(CARD, null, "  Mercado  ", new BigDecimal("10"), 1, LocalDate.of(2027, 3, 1)),
                CLOSES_ON_DAY_10, null);

        assertThat(purchase.getTotalAmount()).isEqualTo(new BigDecimal("10.00"));
        assertThat(purchase.getDescription()).isEqualTo("Mercado");
    }

    private static PurchaseDetails details(String total, int count, LocalDate date) {
        return new PurchaseDetails(CARD, null, "Notebook", new BigDecimal(total), count, date);
    }
}
