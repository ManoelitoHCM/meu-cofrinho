package com.meucofrinho.card;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** cartoes.csv da cópia dos dados (D-183). */
@Component
class CardExporter implements UserDataExporter {

    private final CardRepository cardRepository;

    CardExporter(CardRepository cardRepository) {
        this.cardRepository = cardRepository;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        List<List<String>> rows = cardRepository.findAllByUserIdOrderByName(userId).stream()
                .map(card -> List.of(
                        CsvFile.text(card.getName()),
                        brandName(card.getBrand()),
                        CsvFile.money(card.getCreditLimit()),
                        CsvFile.money(card.getMonthlyBudget()),
                        Integer.toString(card.getDueDay()),
                        Integer.toString(card.getClosingDaysBeforeDue())))
                .toList();
        return List.of(new CsvFile("cartoes.csv",
                List.of("nome", "bandeira", "limite", "teto mensal", "dia do vencimento", "fecha quantos dias antes"),
                rows));
    }

    private static String brandName(CardBrand brand) {
        return switch (brand) {
            case VISA -> "Visa";
            case MASTERCARD -> "Mastercard";
            case ELO -> "Elo";
            case AMERICAN_EXPRESS -> "American Express";
            case HIPERCARD -> "Hipercard";
            case OTHER -> "Outra";
        };
    }
}
