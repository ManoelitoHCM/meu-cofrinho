package com.meucofrinho.travel;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

@Service
class TravelGoalService {

    private final TravelGoalRepository goals;
    private final TravelDepositRepository deposits;
    private final Clock clock;

    TravelGoalService(TravelGoalRepository goals, TravelDepositRepository deposits, Clock clock) {
        this.goals = goals;
        this.deposits = deposits;
        this.clock = clock;
    }

    @Transactional
    TravelGoalResponse create(UUID userId, TravelGoalRequest request) {
        UsageLimits.check(goals.countByUserId(userId), UsageLimits.TRAVEL_GOALS, "metas de viagem por conta");
        TravelGoal goal = goals.save(new TravelGoal(userId, request, today()));
        return responseOf(goal, DepositTotals.NONE);
    }

    @Transactional(readOnly = true)
    Page<TravelGoalResponse> list(UUID userId, Pageable pageable) {
        Page<TravelGoal> page = goals.findAllByUserId(userId, pageable);
        Map<UUID, DepositTotals> totals = totalsOf(page.getContent());
        return page.map(goal -> responseOf(goal, totals.getOrDefault(goal.getId(), DepositTotals.NONE)));
    }

    @Transactional(readOnly = true)
    TravelGoalResponse get(UUID userId, UUID id) {
        return withTotals(getGoal(userId, id));
    }

    @Transactional
    TravelGoalResponse update(UUID userId, UUID id, TravelGoalRequest request) {
        TravelGoal goal = getGoal(userId, id);
        goal.update(request, today());
        return withTotals(goal);
    }

    /** Os aportes vão junto, pelo ON DELETE CASCADE do banco. */
    @Transactional
    void delete(UUID userId, UUID id) {
        goals.delete(getGoal(userId, id));
    }

    @Transactional(readOnly = true)
    Page<TravelDeposit> listDeposits(UUID userId, UUID goalId, Pageable pageable) {
        return deposits.findAllByGoalId(getGoal(userId, goalId).getId(), pageable);
    }

    @Transactional
    TravelDeposit addDeposit(UUID userId, UUID goalId, TravelDepositRequest request) {
        TravelGoal goal = getGoal(userId, goalId);
        UsageLimits.check(deposits.countByGoalId(goal.getId()), UsageLimits.DEPOSITS_PER_GOAL, "aportes por meta");
        return deposits.save(new TravelDeposit(goal.getId(), request, today()));
    }

    @Transactional
    void deleteDeposit(UUID userId, UUID goalId, UUID depositId) {
        TravelGoal goal = getGoal(userId, goalId);
        deposits.delete(deposits.findByIdAndGoalId(depositId, goal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Aporte não encontrado.")));
    }

    /** A meta só é achada se for do usuário: é o que protege também os aportes dela. */
    private TravelGoal getGoal(UUID userId, UUID id) {
        return goals.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
    }

    private TravelGoalResponse withTotals(TravelGoal goal) {
        return responseOf(goal, totalsOf(List.of(goal)).getOrDefault(goal.getId(), DepositTotals.NONE));
    }

    private Map<UUID, DepositTotals> totalsOf(List<TravelGoal> page) {
        if (page.isEmpty()) {
            return Map.of();
        }
        List<UUID> ids = page.stream().map(TravelGoal::getId).toList();
        return deposits.totalsOf(ids, today().withDayOfMonth(1)).stream()
                .collect(Collectors.toMap(DepositTotals::goalId, Function.identity()));
    }

    private TravelGoalResponse responseOf(TravelGoal goal, DepositTotals totals) {
        return TravelGoalResponse.from(goal,
                TravelGoalCalculator.progress(goal.getTargetAmount(), goal.getTravelDate(), totals, today()));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
