package com.meucofrinho.invoice;

import java.time.YearMonth;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.shared.CurrentUserId;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api/v1")
class InvoiceController {

    private final InvoiceService invoiceService;

    InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @GetMapping("/cards/{cardId}/invoices/current")
    InvoiceResponse current(@CurrentUserId UUID userId, @PathVariable UUID cardId) {
        return invoiceService.current(userId, cardId);
    }

    /** Mês no formato 2027-03 (mês em que a fatura fecha). */
    @GetMapping("/cards/{cardId}/invoices/{statementMonth}")
    InvoiceResponse ofMonth(@CurrentUserId UUID userId, @PathVariable UUID cardId,
            @PathVariable YearMonth statementMonth) {
        return invoiceService.of(userId, cardId, statementMonth);
    }

    /** Total por categoria nas faturas vigentes de todos os cartões e nas contas fora do cartão do mês. */
    @GetMapping("/invoices/current/categories")
    CategoryTotalsResponse currentCategories(@CurrentUserId UUID userId) {
        return invoiceService.currentCategoryTotals(userId);
    }

    /** Projeção de 1 a 24 meses; padrão 12. */
    @GetMapping("/invoices/projection")
    ProjectionResponse projection(@CurrentUserId UUID userId,
            @RequestParam(defaultValue = "12") @Min(1) @Max(24) int months) {
        return invoiceService.projection(userId, months);
    }
}
