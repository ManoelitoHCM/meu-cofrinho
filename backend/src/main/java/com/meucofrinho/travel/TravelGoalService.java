package com.meucofrinho.travel;

import java.time.Clock;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.couple.CoupleQueries;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.ForbiddenException;
import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;
import com.meucofrinho.travel.TravelQueries.MonthlySaving;

/**
 * Metas de viagem e aportes. A pessoa vê as próprias metas e as que o parceiro dividiu com ela,
 * enquanto os dois estiverem vinculados (D-190). Só quem criou a meta altera e apaga; cada um só
 * apaga os próprios aportes.
 */
@Service
class TravelGoalService {

    /** Metade de cada um, a não ser que os dois aceitem dividir pela renda (D-204). */
    private static final BigDecimal HALF = new BigDecimal("0.5000");

    private final TravelGoalRepository goals;
    private final TravelDepositRepository deposits;
    private final CoupleQueries couples;
    private final Clock clock;

    TravelGoalService(TravelGoalRepository goals, TravelDepositRepository deposits, CoupleQueries couples,
            Clock clock) {
        this.goals = goals;
        this.deposits = deposits;
        this.couples = couples;
        this.clock = clock;
    }

    @Transactional
    TravelGoalResponse create(UUID userId, TravelGoalRequest request) {
        UsageLimits.check(goals.countByUserId(userId), UsageLimits.TRAVEL_GOALS, "metas de viagem por conta");
        GoalViewer viewer = viewer(userId);
        TravelGoal goal = goals.save(new TravelGoal(userId, request, sharedWith(viewer, request), today()));
        return responseOf(viewer, goal, DepositTotals.NONE);
    }

    @Transactional(readOnly = true)
    Page<TravelGoalResponse> list(UUID userId, Pageable pageable) {
        GoalViewer viewer = viewer(userId);
        Page<TravelGoal> page = goals.findAllVisible(userId, viewer.partnerId(), pageable);
        Map<UUID, DepositTotals> totals = totalsOf(page.getContent(), userId);
        return page.map(goal -> responseOf(viewer, goal, totals.getOrDefault(goal.getId(), DepositTotals.NONE)));
    }

    @Transactional(readOnly = true)
    TravelGoalResponse get(UUID userId, UUID id) {
        GoalViewer viewer = viewer(userId);
        return withTotals(viewer, visibleGoal(viewer, id));
    }

    @Transactional
    TravelGoalResponse update(UUID userId, UUID id, TravelGoalRequest request) {
        GoalViewer viewer = viewer(userId);
        TravelGoal goal = ownGoal(viewer, id);
        goal.update(request, sharedWith(viewer, request), today());
        return withTotals(viewer, goal);
    }

    /** Os aportes vão junto (dos dois, na meta dividida), pelo ON DELETE CASCADE do banco. */
    @Transactional
    void delete(UUID userId, UUID id) {
        goals.delete(ownGoal(viewer(userId), id));
    }

    @Transactional(readOnly = true)
    Page<TravelDeposit> listDeposits(UUID userId, UUID goalId, Pageable pageable) {
        return deposits.findAllByGoalId(visibleGoal(viewer(userId), goalId).getId(), pageable);
    }

    @Transactional
    TravelDeposit addDeposit(UUID userId, UUID goalId, TravelDepositRequest request) {
        TravelGoal goal = visibleGoal(viewer(userId), goalId);
        UsageLimits.check(deposits.countByGoalId(goal.getId()), UsageLimits.DEPOSITS_PER_GOAL, "aportes por meta");
        return deposits.save(new TravelDeposit(goal.getId(), userId, request, today()));
    }

    @Transactional
    void deleteDeposit(UUID userId, UUID goalId, UUID depositId) {
        TravelGoal goal = visibleGoal(viewer(userId), goalId);
        TravelDeposit deposit = deposits.findByIdAndGoalId(depositId, goal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Aporte não encontrado."));
        if (!deposit.getUserId().equals(userId)) {
            throw new ForbiddenException("Só quem guardou pode apagar este aporte.");
        }
        deposits.delete(deposit);
    }

    /** A parte de quem está vendo em cada meta em andamento, para o planejamento (TravelQueries). */
    @Transactional(readOnly = true)
    List<MonthlySaving> monthlySavings(UUID userId) {
        GoalViewer viewer = viewer(userId);
        List<TravelGoal> all = goals.findAllVisible(userId, viewer.partnerId());
        Map<UUID, DepositTotals> totals = totalsOf(all, userId);
        return all.stream()
                .map(goal -> responseOf(viewer, goal, totals.getOrDefault(goal.getId(), DepositTotals.NONE)))
                .filter(goal -> goal.status() == TravelGoalStatus.ACTIVE)
                .map(goal -> new MonthlySaving(goal.name(), goal.myMonthlyAmount(),
                        TravelGoalCalculator.lastSavingMonth(goal.travelDate(), today()), goal.shared()))
                .toList();
    }

    private GoalViewer viewer(UUID userId) {
        return couples.partnerOf(userId)
                .map(partner -> new GoalViewer(userId, partner,
                        couples.incomeShareOf(userId, YearMonth.now(clock)).orElse(HALF)))
                .orElseGet(() -> new GoalViewer(userId, null, BigDecimal.ONE));
    }

    /** Dividir só com quem está vinculado; sem pedir, a meta é só de quem a cria (ou deixa de ser dividida). */
    private UUID sharedWith(GoalViewer viewer, TravelGoalRequest request) {
        if (!request.wantsToShare()) {
            return null;
        }
        if (viewer.partnerId() == null) {
            throw new BusinessRuleException("Para dividir a meta, vincule-se a alguém em Planejar › Casal.");
        }
        return viewer.partnerId();
    }

    /**
     * A meta só é achada se a pessoa puder vê-la: é dela ou está dividida com ela. É o que protege
     * também os aportes. Para quem não pode ver, a meta não existe (404).
     */
    private TravelGoal visibleGoal(GoalViewer viewer, UUID id) {
        return goals.findVisible(id, viewer.userId(), viewer.partnerId())
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
    }

    /** Alterar e apagar: só quem criou. O parceiro vê a meta, então recebe 403, e não 404. */
    private TravelGoal ownGoal(GoalViewer viewer, UUID id) {
        TravelGoal goal = visibleGoal(viewer, id);
        if (!viewer.owns(goal)) {
            throw new ForbiddenException("Só quem criou a meta pode alterá-la ou apagá-la.");
        }
        return goal;
    }

    private TravelGoalResponse withTotals(GoalViewer viewer, TravelGoal goal) {
        DepositTotals totals = totalsOf(List.of(goal), viewer.userId()).getOrDefault(goal.getId(), DepositTotals.NONE);
        return responseOf(viewer, goal, totals);
    }

    private Map<UUID, DepositTotals> totalsOf(List<TravelGoal> page, UUID userId) {
        if (page.isEmpty()) {
            return Map.of();
        }
        List<UUID> ids = page.stream().map(TravelGoal::getId).toList();
        return deposits.totalsOf(ids, userId, today().withDayOfMonth(1)).stream()
                .collect(Collectors.toMap(DepositTotals::goalId, Function.identity()));
    }

    private TravelGoalResponse responseOf(GoalViewer viewer, TravelGoal goal, DepositTotals totals) {
        return TravelGoalResponse.from(goal, TravelGoalCalculator.progress(goal.getTargetAmount(),
                goal.getTravelDate(), totals, today(), viewer.shareOf(goal)), totals, viewer);
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }
}
