package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.invoice.CommitmentQueries;
import com.meucofrinho.planning.PlanningResponse.PlanningMonth;
import com.meucofrinho.planning.PlanningResponse.PlanningTravelGoal;
import com.meucofrinho.travel.TravelQueries;
import com.meucofrinho.travel.TravelQueries.MonthlySaving;

@Service
class PlanningService {

    private final CommitmentQueries commitmentQueries;
    private final TravelQueries travelQueries;
    private final IncomeService incomeService;
    private final SavingsGoalRepository goalRepository;
    private final OpeningBalanceRepository balanceRepository;
    private final Clock clock;

    PlanningService(CommitmentQueries commitmentQueries, TravelQueries travelQueries, IncomeService incomeService,
            SavingsGoalRepository goalRepository, OpeningBalanceRepository balanceRepository, Clock clock) {
        this.commitmentQueries = commitmentQueries;
        this.travelQueries = travelQueries;
        this.incomeService = incomeService;
        this.goalRepository = goalRepository;
        this.balanceRepository = balanceRepository;
        this.clock = clock;
    }

    /** Renda, gastos, meta, a divisão entre viagens e poupança e a sobra de cada mês, do mês atual em diante. */
    @Transactional(readOnly = true)
    PlanningResponse summary(UUID userId, int months) {
        Optional<SavingsGoal> goal = goalRepository.findById(userId);
        Optional<OpeningBalance> balance = balanceRepository.findById(userId);
        List<MonthlySaving> travel = travelQueries.monthlySavings(userId);
        return new PlanningResponse(
                goal.map(SavingsGoalResponse::from).orElse(null),
                balance.map(OpeningBalanceResponse::from).orElse(null),
                travel.stream()
                        .map(saving -> new PlanningTravelGoal(saving.goalName(), saving.monthlyAmount(),
                                saving.lastMonth().toString(), saving.shared()))
                        .toList(),
                calculate(userId, months, goal.orElse(null), balance.orElse(null), travel));
    }

    /**
     * O saldo informado num mês que já passou continua valendo: a conta começa naquele mês, para chegar ao
     * saldo de hoje, e a resposta traz só do mês atual em diante.
     */
    private List<PlanningMonth> calculate(UUID userId, int months, SavingsGoal goal, OpeningBalance balance,
            List<MonthlySaving> travel) {
        YearMonth from = balance == null ? currentMonth() : balance.getMonth();
        BigDecimal openingBalance = balance == null ? null : balance.getAmount();
        int pastMonths = (int) ChronoUnit.MONTHS.between(from, currentMonth());

        return PlanningCalculator.calculate(commitmentQueries.byMonth(userId, from, pastMonths + months),
                incomeService.listAll(userId), goal, travel, openingBalance)
                .subList(pastMonths, pastMonths + months);
    }

    /** Cria a meta ou troca a que existe: cada pessoa tem uma só. */
    @Transactional
    SavingsGoal saveGoal(UUID userId, SavingsGoalRequest request) {
        Optional<SavingsGoal> existing = goalRepository.findById(userId);
        if (existing.isPresent()) {
            existing.get().update(request);
            return existing.get();
        }
        return goalRepository.save(new SavingsGoal(userId, request));
    }

    /** Sem meta, nada a apagar: responde do mesmo jeito (DELETE é idempotente). */
    @Transactional
    void deleteGoal(UUID userId) {
        goalRepository.deleteById(userId);
    }

    /** Grava ou troca o saldo do começo do mês atual. */
    @Transactional
    OpeningBalance saveOpeningBalance(UUID userId, OpeningBalanceRequest request) {
        Optional<OpeningBalance> existing = balanceRepository.findById(userId);
        if (existing.isPresent()) {
            existing.get().update(request.amount(), currentMonth());
            return existing.get();
        }
        return balanceRepository.save(new OpeningBalance(userId, request.amount(), currentMonth()));
    }

    /** Sem saldo, nada a apagar: responde do mesmo jeito, como na meta. */
    @Transactional
    void deleteOpeningBalance(UUID userId) {
        balanceRepository.deleteById(userId);
    }

    private YearMonth currentMonth() {
        return YearMonth.from(LocalDate.now(clock));
    }
}
