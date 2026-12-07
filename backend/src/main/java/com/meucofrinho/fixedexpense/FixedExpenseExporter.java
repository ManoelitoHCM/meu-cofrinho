package com.meucofrinho.fixedexpense;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.card.CardService;
import com.meucofrinho.category.CategoryService;
import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** contas-fixas.csv da cópia dos dados (D-183). */
@Component
class FixedExpenseExporter implements UserDataExporter {

    private final FixedExpenseRepository repository;
    private final CardService cardService;
    private final CategoryService categoryService;

    FixedExpenseExporter(FixedExpenseRepository repository, CardService cardService,
            CategoryService categoryService) {
        this.repository = repository;
        this.cardService = cardService;
        this.categoryService = categoryService;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        Map<UUID, String> cards = cardService.namesById(userId);
        Map<UUID, String> categories = categoryService.namesById(userId);
        List<List<String>> rows = repository.findAllByUserId(userId).stream()
                .sorted(Comparator.comparing(FixedExpense::getName, String.CASE_INSENSITIVE_ORDER))
                .map(expense -> List.of(
                        CsvFile.text(expense.getName()),
                        CsvFile.money(expense.getAmount()),
                        expense.getFrequency() == Frequency.MONTHLY ? "mensal" : "anual",
                        Integer.toString(expense.getDueDay()),
                        CsvFile.number(expense.getDueMonth()),
                        CsvFile.month(expense.getStartMonth()),
                        CsvFile.month(expense.getEndMonth()),
                        CsvFile.text(cards.get(expense.getCardId())),
                        CsvFile.text(categories.get(expense.getCategoryId()))))
                .toList();
        return List.of(new CsvFile("contas-fixas.csv",
                List.of("nome", "valor", "frequência", "dia do vencimento", "mês (anual)", "início", "fim",
                        "cartão", "categoria"),
                rows));
    }
}
