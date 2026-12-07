package com.meucofrinho.planning;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.invoice.CommitmentQueries;
import com.meucofrinho.planning.PlanningResponse.PlanningTravelGoal;
import com.meucofrinho.travel.TravelQueries;
import com.meucofrinho.travel.TravelQueries.MonthlySaving;

@Service
class PlanningService {

    private final CommitmentQueries commitmentQueries;
    private final TravelQueries travelQueries;
    private final IncomeService incomeService;
    private final SavingsGoalRepository goalRepository;

    PlanningService(CommitmentQueries commitmentQueries, TravelQueries travelQueries, IncomeService incomeService,
            SavingsGoalRepository goalRepository) {
        this.commitmentQueries = commitmentQueries;
        this.travelQueries = travelQueries;
        this.incomeService = incomeService;
        this.goalRepository = goalRepository;
    }

    /** Renda, gastos, meta, a divisão entre viagens e poupança e a sobra de cada mês, do mês atual em diante. */
    @Transactional(readOnly = true)
    PlanningResponse summary(UUID userId, int months) {
        Optional<SavingsGoal> goal = goalRepository.findById(userId);
        List<MonthlySaving> travel = travelQueries.monthlySavings(userId);
        return new PlanningResponse(
                goal.map(SavingsGoalResponse::from).orElse(null),
                travel.stream()
                        .map(saving -> new PlanningTravelGoal(saving.goalName(), saving.monthlyAmount(),
                                saving.lastMonth().toString(), saving.shared()))
                        .toList(),
                PlanningCalculator.calculate(commitmentQueries.byMonth(userId, months),
                        incomeService.listAll(userId), goal.orElse(null), travel));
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
}
