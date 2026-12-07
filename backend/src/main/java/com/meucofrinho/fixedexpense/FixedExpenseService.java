package com.meucofrinho.fixedexpense;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.card.CardService;
import com.meucofrinho.category.CategoryService;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

/** API pública do módulo fixedexpense. */
@Service
public class FixedExpenseService {

    private final FixedExpenseRepository repository;
    private final CardService cardService;
    private final CategoryService categoryService;

    FixedExpenseService(FixedExpenseRepository repository, CardService cardService,
            CategoryService categoryService) {
        this.repository = repository;
        this.cardService = cardService;
        this.categoryService = categoryService;
    }

    @Transactional
    public FixedExpense create(UUID userId, FixedExpenseRequest request) {
        UsageLimits.check(repository.countByUserId(userId), UsageLimits.FIXED_EXPENSES, "contas fixas por conta");
        validateReferences(userId, request);
        return repository.save(new FixedExpense(userId, request));
    }

    @Transactional(readOnly = true)
    public Page<FixedExpense> list(UUID userId, Pageable pageable) {
        return repository.findAllByUserId(userId, pageable);
    }

    /** Todas as contas do usuário, para a fatura e a projeção. */
    @Transactional(readOnly = true)
    public List<FixedExpense> listAll(UUID userId) {
        return repository.findAllByUserId(userId);
    }

    @Transactional(readOnly = true)
    public FixedExpense getById(UUID userId, UUID id) {
        return repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Conta fixa não encontrada."));
    }

    @Transactional
    public FixedExpense update(UUID userId, UUID id, FixedExpenseRequest request) {
        FixedExpense expense = getById(userId, id);
        validateReferences(userId, request);
        expense.update(request);
        return expense;
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        repository.delete(getById(userId, id));
    }

    /** Cartão e categoria vêm no corpo: inexistente ou de outro usuário é 422, como nas compras. */
    private void validateReferences(UUID userId, FixedExpenseRequest request) {
        if (request.cardId() != null && cardService.findById(userId, request.cardId()).isEmpty()) {
            throw new BusinessRuleException("Cartão não encontrado.");
        }
        if (request.categoryId() != null && !categoryService.exists(userId, request.categoryId())) {
            throw new BusinessRuleException("Categoria não encontrada.");
        }
    }
}
