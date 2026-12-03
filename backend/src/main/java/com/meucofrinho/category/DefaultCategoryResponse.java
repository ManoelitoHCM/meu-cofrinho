package com.meucofrinho.category;

/** Uma categoria sugerida, para a tela de cadastro mostrar as opções. */
public record DefaultCategoryResponse(DefaultCategory key, String name, String color) {

    static DefaultCategoryResponse from(DefaultCategory category) {
        return new DefaultCategoryResponse(category, category.displayName(), category.color());
    }
}
