package com.meucofrinho.travel;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** metas-de-viagem.csv e aportes.csv da cópia dos dados (D-183). */
@Component
class TravelExporter implements UserDataExporter {

    private final TravelGoalRepository goalRepository;
    private final TravelDepositRepository depositRepository;

    TravelExporter(TravelGoalRepository goalRepository, TravelDepositRepository depositRepository) {
        this.goalRepository = goalRepository;
        this.depositRepository = depositRepository;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        List<TravelGoal> goals = goalRepository.findAllByUserIdOrderByTravelDate(userId);
        Map<UUID, String> names = goals.stream().collect(Collectors.toMap(TravelGoal::getId, TravelGoal::getName));

        List<List<String>> goalRows = goals.stream()
                .map(goal -> List.of(
                        CsvFile.text(goal.getName()),
                        CsvFile.money(goal.getTargetAmount()),
                        CsvFile.date(goal.getTravelDate())))
                .toList();
        List<TravelDeposit> deposits = goals.isEmpty() ? List.of()
                : depositRepository.findAllByGoalIdInOrderByDepositDate(names.keySet());
        List<List<String>> depositRows = deposits.stream()
                .map(deposit -> List.of(
                        CsvFile.text(names.get(deposit.getGoalId())),
                        CsvFile.date(deposit.getDepositDate()),
                        CsvFile.money(deposit.getAmount())))
                .toList();

        return List.of(
                new CsvFile("metas-de-viagem.csv", List.of("nome", "valor", "data da viagem"), goalRows),
                new CsvFile("aportes.csv", List.of("meta", "data", "valor"), depositRows));
    }
}
