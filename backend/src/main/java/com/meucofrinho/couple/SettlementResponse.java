package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Acerto do casal num mês (D-203). Cada um marca as próprias categorias "do casal"; o que gastou nelas
 * no mês é o que pagou pelos dois. myCategories traz só as de quem está vendo: do parceiro, só o total.
 *
 * partnerPaid só vem se o parceiro marcou alguma categoria; a divisão (mySharePercent, myPart,
 * partnerPart e balance) só quando os dois marcaram. balance positivo: o parceiro deve a quem está
 * vendo; negativo: quem está vendo deve ao parceiro.
 *
 * incomeSplitAgreed: os dois aceitaram dividir pela renda. byIncome: a divisão usou a renda (os dois
 * aceitaram e os dois têm renda no mês); sem isso, meio a meio (D-204).
 */
record SettlementResponse(
        String month,
        String partnerName,
        boolean myCategoriesChosen,
        boolean partnerCategoriesChosen,
        BigDecimal myPaid,
        List<SettlementCategory> myCategories,
        @Schema(nullable = true) BigDecimal partnerPaid,
        boolean incomeSplitAgreed,
        boolean byIncome,
        @Schema(nullable = true) BigDecimal mySharePercent,
        @Schema(nullable = true) BigDecimal myPart,
        @Schema(nullable = true) BigDecimal partnerPart,
        @Schema(nullable = true) BigDecimal balance) {

    record SettlementCategory(UUID categoryId, String name, BigDecimal total) {
    }
}
