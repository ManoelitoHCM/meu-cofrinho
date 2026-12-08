package com.meucofrinho.category;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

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
        UsageLimits.check(categoryRepository.countByUserId(userId), UsageLimits.CATEGORIES, "categorias por conta");
        String name = request.name().trim();
        if (categoryRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new ConflictException(DUPLICATE_NAME);
        }
        Category category = new Category(userId, name, request.color());
        category.setSharedWithCouple(Boolean.TRUE.equals(request.sharedWithCouple()));
        return saveAndFlush(category);
    }

    /** Catálogo das categorias sugeridas, na ordem em que aparecem no cadastro. */
    public List<DefaultCategory> defaults() {
        return Arrays.asList(DefaultCategory.values());
    }

    /**
     * Cria as categorias sugeridas que a pessoa marcou no cadastro. Chamado pelo módulo auth na
     * mesma transação do cadastro: se falhar, a conta também não é criada.
     * Pula as que já existem com o mesmo nome, para a chamada poder se repetir sem erro.
     */
    @Transactional
    public void createDefaults(UUID userId, Set<DefaultCategory> chosen) {
        List<Category> categories = chosen.stream()
                .sorted()
                .filter(category -> !categoryRepository.existsByUserIdAndNameIgnoreCase(userId, category.displayName()))
                .map(category -> new Category(userId, category.displayName(), category.color()))
                .toList();
        categoryRepository.saveAll(categories);
    }

    @Transactional(readOnly = true)
    public Page<Category> list(UUID userId, Pageable pageable) {
        return categoryRepository.findAllByUserId(userId, pageable);
    }

    /** Nome de cada categoria do usuário, pelo id, para outros módulos (são no máximo 100, UsageLimits). */
    @Transactional(readOnly = true)
    public Map<UUID, String> namesById(UUID userId) {
        return categoryRepository.findAllByUserIdOrderByName(userId).stream()
                .collect(Collectors.toMap(Category::getId, Category::getName));
    }

    /** As categorias que a pessoa divide com o parceiro, para o acerto do casal (D-203). */
    @Transactional(readOnly = true)
    public Map<UUID, String> coupleCategories(UUID userId) {
        return categoryRepository.findAllByUserIdAndSharedWithCoupleTrue(userId).stream()
                .collect(Collectors.toMap(Category::getId, Category::getName));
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
        if (request.sharedWithCouple() != null) {
            category.setSharedWithCouple(request.sharedWithCouple());
        }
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
