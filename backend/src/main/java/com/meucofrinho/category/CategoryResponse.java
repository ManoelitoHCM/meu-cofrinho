package com.meucofrinho.category;

import java.util.UUID;
import io.swagger.v3.oas.annotations.media.Schema;

public record CategoryResponse(UUID id, String name, @Schema(nullable = true) String color) {

    static CategoryResponse from(Category category) {
        return new CategoryResponse(category.getId(), category.getName(), category.getColor());
    }
}
