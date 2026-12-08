package com.meucofrinho.category;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * sharedWithCouple é opcional: sem ele, a categoria nova não é do casal e a que já existe continua como
 * estava (versões antigas do app não mandam o campo, D-203).
 */
public record CategoryRequest(
        @NotBlank @Size(max = 50) String name,
        @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "deve estar no formato #RRGGBB") String color,
        @Schema(nullable = true) Boolean sharedWithCouple) {
}
