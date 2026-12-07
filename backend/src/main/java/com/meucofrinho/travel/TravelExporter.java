package com.meucofrinho.travel;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/**
 * metas-de-viagem.csv e aportes.csv da cópia dos dados (D-183). As metas são as que a pessoa criou;
 * os aportes são os que ela fez, também na meta que o parceiro dividiu com ela. Os aportes do
 * parceiro são dados dele e ficam de fora (D-190).
 */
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
        List<List<String>> goalRows = goals.stream()
                .map(goal -> List.of(
                        CsvFile.text(goal.getName()),
                        CsvFile.money(goal.getTargetAmount()),
                        CsvFile.date(goal.getTravelDate()),
                        CsvFile.yesNo(goal.getSharedWith() != null)))
                .toList();

        List<TravelDeposit> deposits = depositRepository.findAllByUserIdOrderByDepositDate(userId);
        Set<UUID> goalIds = deposits.stream().map(TravelDeposit::getGoalId).collect(Collectors.toSet());
        Map<UUID, String> names = goalRepository.findAllById(goalIds).stream()
                .collect(Collectors.toMap(TravelGoal::getId, TravelGoal::getName));
        List<List<String>> depositRows = deposits.stream()
                .map(deposit -> List.of(
                        CsvFile.text(names.get(deposit.getGoalId())),
                        CsvFile.date(deposit.getDepositDate()),
                        CsvFile.money(deposit.getAmount())))
                .toList();

        return List.of(
                new CsvFile("metas-de-viagem.csv", List.of("nome", "valor", "data da viagem", "dividida com o parceiro"),
                        goalRows),
                new CsvFile("aportes.csv", List.of("meta", "data", "valor"), depositRows));
    }
}
