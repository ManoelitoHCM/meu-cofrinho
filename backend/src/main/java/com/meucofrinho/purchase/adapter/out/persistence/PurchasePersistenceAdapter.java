package com.meucofrinho.purchase.adapter.out.persistence;

import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import com.meucofrinho.purchase.application.PurchaseFilter;
import com.meucofrinho.purchase.application.PurchaseRepository;
import com.meucofrinho.purchase.domain.Installment;
import com.meucofrinho.purchase.domain.Purchase;
import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.ResourceNotFoundException;

/** Implementa a porta PurchaseRepository com JPA, convertendo entre domínio e entidades. */
@Component
class PurchasePersistenceAdapter implements PurchaseRepository {

    /** Índice único da migração V6. */
    private static final String IDEMPOTENCY_INDEX = "ux_purchases_user_id_idempotency_key";

    private final PurchaseJpaRepository jpaRepository;

    PurchasePersistenceAdapter(PurchaseJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Purchase save(Purchase purchase) {
        PurchaseJpaEntity entity = purchase.getId() == null
                ? new PurchaseJpaEntity(purchase.getUserId(), purchase.getIdempotencyKey())
                : jpaRepository.findByIdAndUserId(purchase.getId(), purchase.getUserId())
                        .orElseThrow(() -> new ResourceNotFoundException("Compra não encontrada."));

        copyToEntity(purchase, entity);
        try {
            return toDomain(jpaRepository.saveAndFlush(entity));
        } catch (DataIntegrityViolationException ex) {
            // O reenvio chegou junto com o original: o índice único do banco barra o segundo.
            if (ex.getCause() instanceof ConstraintViolationException violation
                    && IDEMPOTENCY_INDEX.equals(violation.getConstraintName())) {
                throw new ConflictException("Esta compra já está sendo gravada. Confira a lista antes de tentar de novo.");
            }
            throw ex;
        }
    }

    @Override
    public Optional<Purchase> findByIdAndUserId(UUID id, UUID userId) {
        return jpaRepository.findByIdAndUserId(id, userId).map(PurchasePersistenceAdapter::toDomain);
    }

    @Override
    public long countByUser(UUID userId) {
        return jpaRepository.countByUserId(userId);
    }

    @Override
    public Optional<Purchase> findByIdempotencyKey(UUID userId, String idempotencyKey) {
        return jpaRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey)
                .map(PurchasePersistenceAdapter::toDomain);
    }

    @Override
    public List<Purchase> findAllByCard(UUID userId, UUID cardId) {
        return jpaRepository.findAllByUserIdAndCardIdOrderByPurchaseDate(userId, cardId).stream()
                .map(PurchasePersistenceAdapter::toDomain)
                .toList();
    }

    @Override
    public List<Purchase> findAllByUser(UUID userId) {
        return jpaRepository.findAllByUserIdOrderByPurchaseDate(userId).stream()
                .map(PurchasePersistenceAdapter::toDomain)
                .toList();
    }

    @Override
    public Page<Purchase> findAll(UUID userId, PurchaseFilter filter, Pageable pageable) {
        return jpaRepository.search(userId, filter.cardId(), filter.categoryId(), filter.withoutCategory(), pageable)
                .map(PurchasePersistenceAdapter::toDomain);
    }

    @Override
    public void delete(Purchase purchase) {
        jpaRepository.findByIdAndUserId(purchase.getId(), purchase.getUserId()).ifPresent(jpaRepository::delete);
    }

    private static void copyToEntity(Purchase purchase, PurchaseJpaEntity entity) {
        entity.setCardId(purchase.getCardId());
        entity.setCategoryId(purchase.getCategoryId());
        entity.setDescription(purchase.getDescription());
        entity.setTotalAmount(purchase.getTotalAmount());
        entity.setInstallmentCount(purchase.getInstallmentCount());
        entity.setPurchaseDate(purchase.getPurchaseDate());
        syncInstallments(purchase, entity);
    }

    /**
     * Atualiza as parcelas existentes no lugar e só cria ou remove as que sobram.
     * Apagar todas e inserir de novo violaria o índice único (purchase_id, number):
     * o Hibernate executa os INSERTs antes dos DELETEs ao gravar.
     */
    private static void syncInstallments(Purchase purchase, PurchaseJpaEntity entity) {
        List<Installment> target = purchase.getInstallments();
        List<InstallmentJpaEntity> current = entity.getInstallments();

        while (current.size() > target.size()) {
            current.remove(current.size() - 1);
        }
        for (Installment installment : target) {
            int index = installment.number() - 1;
            if (index >= current.size()) {
                current.add(new InstallmentJpaEntity(entity, installment.number()));
            }
            current.get(index).update(purchase.getCardId(), installment.amount(),
                    installment.statementMonth().atDay(1));
        }
    }

    private static Purchase toDomain(PurchaseJpaEntity entity) {
        List<Installment> installments = entity.getInstallments().stream()
                .map(i -> new Installment(i.getNumber(), i.getAmount(), YearMonth.from(i.getStatementMonth())))
                .toList();
        return Purchase.restore(entity.getId(), entity.getUserId(), entity.getIdempotencyKey(),
                entity.getCardId(), entity.getCategoryId(), entity.getDescription(), entity.getTotalAmount(),
                entity.getPurchaseDate(), installments);
    }
}
