package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TravelDepositRepository extends JpaRepository<TravelDeposit, UUID> {

    Page<TravelDeposit> findAllByGoalId(UUID goalId, Pageable pageable);

    Optional<TravelDeposit> findByIdAndGoalId(UUID id, UUID goalId);

    /**
     * Totais de várias metas numa consulta só (sem uma consulta por meta na listagem): de todos e só
     * os aportes de userId. Metas sem aporte não aparecem no resultado.
     */
    @Query("""
            select new com.meucofrinho.travel.DepositTotals(
                d.goalId,
                sum(d.amount),
                sum(case when d.depositDate >= :monthStart then d.amount end),
                sum(case when d.userId = :userId then d.amount end),
                sum(case when d.userId = :userId and d.depositDate >= :monthStart then d.amount end))
            from TravelDeposit d
            where d.goalId in :goalIds
            group by d.goalId""")
    List<DepositTotals> totalsOf(Collection<UUID> goalIds, UUID userId, LocalDate monthStart);

    /** Os aportes que a pessoa fez, em qualquer meta: os dela e os da meta do parceiro (cópia dos dados). */
    List<TravelDeposit> findAllByUserIdOrderByDepositDate(UUID userId);

    long countByGoalId(UUID goalId);

    /** Quanto a pessoa guardou entre duas datas, em qualquer meta (as dela e as do parceiro). */
    @Query("""
            select coalesce(sum(d.amount), 0)
            from TravelDeposit d
            where d.userId = :userId and d.depositDate between :from and :to""")
    BigDecimal sumByUserBetween(UUID userId, LocalDate from, LocalDate to);
}
