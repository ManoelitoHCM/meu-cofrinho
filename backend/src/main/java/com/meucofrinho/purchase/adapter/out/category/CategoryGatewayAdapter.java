package com.meucofrinho.purchase.adapter.out.category;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.category.CategoryService;
import com.meucofrinho.purchase.application.CategoryGateway;

@Component
class CategoryGatewayAdapter implements CategoryGateway {

    private final CategoryService categoryService;

    CategoryGatewayAdapter(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @Override
    public boolean exists(UUID userId, UUID categoryId) {
        return categoryService.exists(userId, categoryId);
    }
}
