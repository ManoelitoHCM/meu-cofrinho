package com.meucofrinho.planning;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.shared.CurrentUserId;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api/v1/planning")
class PlanningController {

    private final PlanningService service;

    PlanningController(PlanningService service) {
        this.service = service;
    }

    /** Sobra de 1 a 24 meses, do mês atual em diante; padrão 12, como a projeção. */
    @GetMapping
    PlanningResponse summary(@CurrentUserId UUID userId,
            @RequestParam(defaultValue = "12") @Min(1) @Max(24) int months) {
        return service.summary(userId, months);
    }

    /** PUT: a meta é uma só por pessoa, então criar e trocar são a mesma operação. */
    @PutMapping("/savings-goal")
    SavingsGoalResponse saveSavingsGoal(@CurrentUserId UUID userId,
            @Valid @RequestBody SavingsGoalRequest request) {
        return SavingsGoalResponse.from(service.saveGoal(userId, request));
    }

    @DeleteMapping("/savings-goal")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteSavingsGoal(@CurrentUserId UUID userId) {
        service.deleteGoal(userId);
    }

    /** PUT, como a meta: o saldo é um só por pessoa e vale para o começo do mês atual. */
    @PutMapping("/opening-balance")
    OpeningBalanceResponse saveOpeningBalance(@CurrentUserId UUID userId,
            @Valid @RequestBody OpeningBalanceRequest request) {
        return OpeningBalanceResponse.from(service.saveOpeningBalance(userId, request));
    }

    @DeleteMapping("/opening-balance")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteOpeningBalance(@CurrentUserId UUID userId) {
        service.deleteOpeningBalance(userId);
    }
}
