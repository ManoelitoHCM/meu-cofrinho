package com.meucofrinho.planning;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** rendas.csv, meta-de-guardar.csv e saldo-inicial.csv da cópia dos dados (D-183). */
@Component
class PlanningExporter implements UserDataExporter {

    private final IncomeRepository incomeRepository;
    private final SavingsGoalRepository savingsGoalRepository;
    private final OpeningBalanceRepository openingBalanceRepository;

    PlanningExporter(IncomeRepository incomeRepository, SavingsGoalRepository savingsGoalRepository,
            OpeningBalanceRepository openingBalanceRepository) {
        this.incomeRepository = incomeRepository;
        this.savingsGoalRepository = savingsGoalRepository;
        this.openingBalanceRepository = openingBalanceRepository;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        List<List<String>> incomes = incomeRepository.findAllByUserId(userId).stream()
                .sorted(Comparator.comparing(Income::getName, String.CASE_INSENSITIVE_ORDER))
                .map(income -> List.of(
                        CsvFile.text(income.getName()),
                        typeName(income.getType()),
                        CsvFile.money(income.getAmount()),
                        CsvFile.money(income.getNetAmount()),
                        income.getFrequency() == IncomeFrequency.MONTHLY ? "mensal" : "anual",
                        CsvFile.number(income.getPaymentMonth()),
                        CsvFile.number(income.getVacationDays()),
                        CsvFile.number(income.getSoldVacationDays()),
                        CsvFile.month(income.getStartMonth()),
                        CsvFile.month(income.getEndMonth())))
                .toList();
        List<List<String>> goal = savingsGoalRepository.findById(userId)
                .map(savingsGoal -> List.of(List.of(
                        savingsGoal.getMode() == SavingsGoalMode.AMOUNT ? "valor por mês" : "porcentagem da renda",
                        CsvFile.money(savingsGoal.getValue()))))
                .orElse(List.of());
        List<List<String>> balance = openingBalanceRepository.findById(userId)
                .map(opening -> List.of(List.of(
                        CsvFile.month(opening.getMonth()), CsvFile.money(opening.getAmount()))))
                .orElse(List.of());

        return List.of(
                new CsvFile("rendas.csv",
                        List.of("nome", "tipo", "valor informado", "valor que entra", "frequência",
                                "mês (anual)", "dias de férias", "dias vendidos", "início", "fim"),
                        incomes),
                new CsvFile("meta-de-guardar.csv", List.of("tipo", "valor"), goal),
                new CsvFile("saldo-inicial.csv", List.of("começo do mês", "saldo"), balance));
    }

    private static String typeName(IncomeType type) {
        return switch (type) {
            case NET -> "líquido";
            case GROSS_SALARY -> "salário bruto (CLT)";
            case THIRTEENTH_FIRST -> "13º, 1ª parcela";
            case THIRTEENTH_SECOND -> "13º, 2ª parcela";
            case THIRTEENTH_SINGLE -> "13º, parcela única";
            case VACATION -> "férias";
        };
    }
}
