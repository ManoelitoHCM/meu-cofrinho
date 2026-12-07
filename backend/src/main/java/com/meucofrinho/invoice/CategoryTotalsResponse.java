package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Quanto cada categoria soma nas faturas vigentes. categories vem do maior total para o menor;
 * categoryId null reúne o que não tem categoria.
 */
record CategoryTotalsResponse(BigDecimal total, List<CategoryTotal> categories) {

    record CategoryTotal(@Schema(nullable = true) UUID categoryId, BigDecimal total, int itemCount) {
    }
}
