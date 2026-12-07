package com.meucofrinho.planning;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

@Service
class IncomeService {

    private final IncomeRepository repository;

    IncomeService(IncomeRepository repository) {
        this.repository = repository;
    }

    @Transactional
    Income create(UUID userId, IncomeRequest request) {
        UsageLimits.check(repository.countByUserId(userId), UsageLimits.INCOMES, "rendas por conta");
        return repository.save(new Income(userId, request));
    }

    @Transactional(readOnly = true)
    Page<Income> list(UUID userId, Pageable pageable) {
        return repository.findAllByUserId(userId, pageable);
    }

    /** Todas as rendas do usuário, para o cálculo da sobra. */
    @Transactional(readOnly = true)
    List<Income> listAll(UUID userId) {
        return repository.findAllByUserId(userId);
    }

    @Transactional(readOnly = true)
    Income getById(UUID userId, UUID id) {
        return repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Renda não encontrada."));
    }

    @Transactional
    Income update(UUID userId, UUID id, IncomeRequest request) {
        Income income = getById(userId, id);
        income.update(request);
        return income;
    }

    @Transactional
    void delete(UUID userId, UUID id) {
        repository.delete(getById(userId, id));
    }
}
