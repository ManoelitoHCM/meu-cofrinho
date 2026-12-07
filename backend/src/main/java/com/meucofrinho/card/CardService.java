package com.meucofrinho.card;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

/** API pública do módulo card. Todo método recebe o userId: não existe acesso "sem dono". */
@Service
public class CardService {

    private final CardRepository cardRepository;
    private final ApplicationEventPublisher events;

    CardService(CardRepository cardRepository, ApplicationEventPublisher events) {
        this.cardRepository = cardRepository;
        this.events = events;
    }

    @Transactional
    public Card create(UUID userId, CardRequest request) {
        UsageLimits.check(cardRepository.countByUserId(userId), UsageLimits.CARDS, "cartões por conta");
        Card card = new Card(userId, request.name(), request.brand(), request.creditLimit(),
                request.monthlyBudget(), request.dueDay(), request.closingDaysBeforeDue());
        return cardRepository.save(card);
    }

    @Transactional(readOnly = true)
    public Page<Card> list(UUID userId, Pageable pageable) {
        return cardRepository.findAllByUserId(userId, pageable);
    }

    /** Todos os cartões do usuário, sem paginação: um usuário tem poucos cartões. */
    @Transactional(readOnly = true)
    public List<Card> listAll(UUID userId) {
        return cardRepository.findAllByUserIdOrderByName(userId);
    }

    /** Nome de cada cartão do usuário, pelo id, para outros módulos. */
    @Transactional(readOnly = true)
    public Map<UUID, String> namesById(UUID userId) {
        return listAll(userId).stream().collect(Collectors.toMap(Card::getId, Card::getName));
    }

    /** Cartão de outro usuário responde 404, não 403: não confirmamos que o id existe. */
    @Transactional(readOnly = true)
    public Card getById(UUID userId, UUID cardId) {
        return cardRepository.findByIdAndUserId(cardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));
    }

    /** Para outros módulos (ex.: purchase) checarem se o cartão existe e é do usuário. */
    @Transactional(readOnly = true)
    public Optional<Card> findById(UUID userId, UUID cardId) {
        return cardRepository.findByIdAndUserId(cardId, userId);
    }

    /**
     * Sem save(): a entidade está gerenciada pelo JPA e as mudanças vão para o banco no commit.
     *
     * Se o vencimento ou o fechamento mudarem, avisa os outros módulos (CardBillingCycleChanged):
     * o de compras recalcula em que fatura cai cada parcela. O evento é síncrono, na mesma transação:
     * ou o cartão e as parcelas mudam juntos, ou nada muda.
     */
    @Transactional
    public Card update(UUID userId, UUID cardId, CardRequest request) {
        Card card = getById(userId, cardId);
        BillingCycle previousCycle = card.billingCycle();
        card.update(request.name(), request.brand(), request.creditLimit(),
                request.monthlyBudget(), request.dueDay(), request.closingDaysBeforeDue());
        if (!card.billingCycle().equals(previousCycle)) {
            events.publishEvent(new CardBillingCycleChanged(userId, cardId, card.billingCycle()));
        }
        return card;
    }

    /**
     * Cartão com compras ou contas fixas não pode ser apagado: as faturas perderiam a origem.
     * O banco barra pela chave estrangeira; o flush faz o erro aparecer aqui dentro.
     */
    @Transactional
    public void delete(UUID userId, UUID cardId) {
        try {
            cardRepository.delete(getById(userId, cardId));
            cardRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Não é possível apagar um cartão com compras ou contas fixas vinculadas.");
        }
    }
}
