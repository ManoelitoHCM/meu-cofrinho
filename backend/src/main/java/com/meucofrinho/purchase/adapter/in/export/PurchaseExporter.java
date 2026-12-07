package com.meucofrinho.purchase.adapter.in.export;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.purchase.application.PurchaseService;
import com.meucofrinho.purchase.application.PurchaseService.PurchaseExport;
import com.meucofrinho.purchase.domain.Installment;
import com.meucofrinho.purchase.domain.Purchase;
import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** compras.csv e parcelas.csv da cópia dos dados (D-183). */
@Component
class PurchaseExporter implements UserDataExporter {

    private final PurchaseService purchaseService;

    PurchaseExporter(PurchaseService purchaseService) {
        this.purchaseService = purchaseService;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        PurchaseExport data = purchaseService.export(userId);
        List<List<String>> purchases = new ArrayList<>();
        List<List<String>> installments = new ArrayList<>();

        for (Purchase purchase : data.purchases()) {
            String card = CsvFile.text(data.cardNames().get(purchase.getCardId()));
            String description = CsvFile.text(purchase.getDescription());
            purchases.add(List.of(
                    CsvFile.date(purchase.getPurchaseDate()),
                    description,
                    CsvFile.money(purchase.getTotalAmount()),
                    Integer.toString(purchase.getInstallmentCount()),
                    card,
                    CsvFile.text(data.categoryNames().get(purchase.getCategoryId()))));

            for (Installment installment : purchase.getInstallments()) {
                installments.add(List.of(
                        CsvFile.date(purchase.getPurchaseDate()),
                        description,
                        Integer.toString(installment.number()),
                        Integer.toString(purchase.getInstallmentCount()),
                        CsvFile.money(installment.amount()),
                        CsvFile.month(installment.statementMonth()),
                        card));
            }
        }

        return List.of(
                new CsvFile("compras.csv",
                        List.of("data", "descrição", "valor total", "parcelas", "cartão", "categoria"), purchases),
                new CsvFile("parcelas.csv",
                        List.of("data da compra", "descrição", "parcela", "de", "valor", "fatura", "cartão"),
                        installments));
    }
}
