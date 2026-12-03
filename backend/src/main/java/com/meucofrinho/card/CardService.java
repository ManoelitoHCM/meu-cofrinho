package com.meucofrinho.card;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ResourceNotFoundException;

/** API pública do módulo card. Todo método recebe o userId: não existe acesso "sem dono". */
@Service
public class CardService {

    private final CardRepository cardRepository;

    CardService(CardRepository cardRepository) {
        this.cardRepository = cardRepository;
    }

    @Transactional
    public Card create(UUID userId, CardRequest request) {
        Card card = new Card(userId, request.name(), request.brand(), request.creditLimit(),
                request.monthlyBudget(), request.closingDay(), request.dueDay());
        return cardRepository.save(card);
    }

    @Transactional(readOnly = true)
    public Page<Card> list(UUID userId, Pageable pageable) {
        return cardRepository.findAllByUserId(userId, pageable);
    }

    /** Cartão de outro usuário responde 404, não 403: não confirmamos que o id existe. */
    @Transactional(readOnly = true)
    public Card getById(UUID userId, UUID cardId) {
        return cardRepository.findByIdAndUserId(cardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));
    }

    /** Sem save(): a entidade está gerenciada pelo JPA e as mudanças vão para o banco no commit. */
    @Transactional
    public Card update(UUID userId, UUID cardId, CardRequest request) {
        Card card = getById(userId, cardId);
        card.update(request.name(), request.brand(), request.creditLimit(),
                request.monthlyBudget(), request.closingDay(), request.dueDay());
        return card;
    }

    @Transactional
    public void delete(UUID userId, UUID cardId) {
        cardRepository.delete(getById(userId, cardId));
    }
}
