package com.meucofrinho.category;

import java.util.UUID;
import io.swagger.v3.oas.annotations.media.Schema;

/** sharedWithCouple: o total do mês nesta categoria entra no acerto do casal (D-203). */
public record CategoryResponse(UUID id, String name, @Schema(nullable = true) String color,
        boolean sharedWithCouple) {

    static CategoryResponse from(Category category) {
        return new CategoryResponse(category.getId(), category.getName(), category.getColor(),
                category.isSharedWithCouple());
    }
}
