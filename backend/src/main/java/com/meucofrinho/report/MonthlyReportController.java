package com.meucofrinho.report;

import java.time.YearMonth;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.shared.CurrentUserId;

@RestController
@RequestMapping("/api/v1/reports")
class MonthlyReportController {

    private final MonthlyReportService service;

    MonthlyReportController(MonthlyReportService service) {
        this.service = service;
    }

    /** Fechamento do mês (formato 2026-11); sem month, o mês que acabou. Mês que ainda não começou: 422. */
    @GetMapping("/monthly")
    MonthlyReportResponse monthly(@CurrentUserId UUID userId, @RequestParam(required = false) YearMonth month) {
        return service.monthly(userId, month == null ? service.lastClosedMonth() : month);
    }
}
