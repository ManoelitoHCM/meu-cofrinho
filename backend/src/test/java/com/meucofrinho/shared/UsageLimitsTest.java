package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class UsageLimitsTest {

    @Test
    void shouldAllowUntilTheLimit() {
        assertThatNoException().isThrownBy(() -> UsageLimits.check(29, UsageLimits.CARDS, "cartões por conta"));
    }

    @Test
    void shouldRefuseAtTheLimitWithTheNumberInPortuguese() {
        assertThatThrownBy(() -> UsageLimits.check(10_000, UsageLimits.PURCHASES, "compras por conta"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Você chegou ao limite de 10.000 compras por conta.");
    }
}
