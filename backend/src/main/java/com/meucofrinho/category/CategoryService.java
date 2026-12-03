package com.meucofrinho.category;

import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.ResourceNotFoundException;

/** API pública do módulo category. */
@Service
public class CategoryService {

    private static final String DUPLICATE_NAME = "Já existe uma categoria com esse nome.";

    private final CategoryRepository categoryRepository;

    CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Transactional
    public Category create(UUID userId, CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new ConflictException(DUPLICATE_NAME);
        }
        return saveAndFlush(new Category(userId, name, request.color()));
    }

    @Transactional(readOnly = true)
    public Page<Category> list(UUID userId, Pageable pageable) {
        return categoryRepository.findAllByUserId(userId, pageable);
    }

    @Transactional(readOnly = true)
    public Category getById(UUID userId, UUID categoryId) {
        return categoryRepository.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria não encontrada."));
    }

    /** Para outros módulos (ex.: purchase) checarem se a categoria existe e é do usuário. */
    @Transactional(readOnly = true)
    public boolean exists(UUID userId, UUID categoryId) {
        return categoryRepository.findByIdAndUserId(categoryId, userId).isPresent();
    }

    @Transactional
    public Category update(UUID userId, UUID categoryId, CategoryRequest request) {
        Category category = getById(userId, categoryId);
        String name = request.name().trim();
        if (categoryRepository.existsByUserIdAndNameIgnoreCaseAndIdNot(userId, name, categoryId)) {
            throw new ConflictException(DUPLICATE_NAME);
        }
        category.update(name, request.color());
        return saveAndFlush(category);
    }

    @Transactional
    public void delete(UUID userId, UUID categoryId) {
        categoryRepository.delete(getById(userId, categoryId));
    }

    /** O flush força o INSERT/UPDATE agora, para o índice único barrar uma corrida aqui dentro. */
    private Category saveAndFlush(Category category) {
        try {
            return categoryRepository.saveAndFlush(category);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException(DUPLICATE_NAME);
        }
    }
}
