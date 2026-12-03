package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Consultas de leitura sobre as parcelas. As somas são feitas pelo banco (SUM + GROUP BY),
 * não carregando parcela por parcela para somar em Java.
 */
interface InstallmentJpaRepository extends JpaRepository<InstallmentJpaEntity, UUID> {

    @Query("""
            select new com.meucofrinho.purchase.adapter.out.persistence.MonthlyTotalRow(
                       i.cardId, i.statementMonth, sum(i.amount))
            from InstallmentJpaEntity i
            where i.userId = :userId and i.statementMonth between :from and :to
            group by i.cardId, i.statementMonth
            """)
    List<MonthlyTotalRow> sumByCardAndMonth(@Param("userId") UUID userId,
            @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
            select new com.meucofrinho.purchase.adapter.out.persistence.InvoiceItemRow(
                       p.id, p.description, p.categoryId, p.purchaseDate,
                       i.number, p.installmentCount, i.amount)
            from InstallmentJpaEntity i join i.purchase p
            where i.userId = :userId and i.cardId = :cardId and i.statementMonth = :month
            order by p.purchaseDate, p.description
            """)
    List<InvoiceItemRow> findItems(@Param("userId") UUID userId, @Param("cardId") UUID cardId,
            @Param("month") LocalDate month);

    @Query("""
            select sum(i.amount)
            from InstallmentJpaEntity i
            where i.userId = :userId and i.cardId = :cardId and i.statementMonth >= :from
            """)
    /** null quando não há parcelas (SUM de nada é NULL no SQL). */
    BigDecimal sumFrom(@Param("userId") UUID userId, @Param("cardId") UUID cardId,
            @Param("from") LocalDate from);
}
