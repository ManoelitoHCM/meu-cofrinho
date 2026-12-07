package com.meucofrinho.travel;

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

    List<TravelDeposit> findAllByGoalIdInOrderByDepositDate(Collection<UUID> goalIds);

    Optional<TravelDeposit> findByIdAndGoalId(UUID id, UUID goalId);

    /**
     * Totais de várias metas numa consulta só (sem uma consulta por meta na listagem).
     * Metas sem aporte não aparecem no resultado.
     */
    @Query("""
            select new com.meucofrinho.travel.DepositTotals(
                d.goalId,
                sum(d.amount),
                sum(case when d.depositDate >= :monthStart then d.amount end))
            from TravelDeposit d
            where d.goalId in :goalIds
            group by d.goalId""")
    List<DepositTotals> totalsOf(Collection<UUID> goalIds, LocalDate monthStart);

    long countByGoalId(UUID goalId);
}
