package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.net.URI;
import java.util.UUID;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.shared.PageResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;

@RestController
@RequestMapping("/api/v1/incomes")
class IncomeController {

    private final IncomeService service;

    IncomeController(IncomeService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<IncomeResponse> create(@CurrentUserId UUID userId, @Valid @RequestBody IncomeRequest request) {
        Income income = service.create(userId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(income.getId())
                .toUri();
        return ResponseEntity.created(location).body(IncomeResponse.from(income));
    }

    @GetMapping
    PageResponse<IncomeResponse> list(@CurrentUserId UUID userId,
            @ParameterObject @PageableDefault(sort = "name") Pageable pageable) {
        return PageResponse.from(service.list(userId, pageable).map(IncomeResponse::from));
    }

    /**
     * Prévia do formulário: a conta de uma renda a partir do salário bruto (mês, 13º ou férias),
     * com as tabelas que a API usa (D-170, D-172).
     */
    @GetMapping("/estimate")
    IncomeEstimate estimate(@RequestParam IncomeType type,
            @RequestParam @Positive @Digits(integer = 10, fraction = 2) BigDecimal salary,
            @RequestParam(required = false) @Min(5) @Max(30) Integer vacationDays,
            @RequestParam(required = false) @Min(0) @Max(10) Integer soldVacationDays) {
        return SalaryCalculator.estimate(type, salary, vacationDays, soldVacationDays);
    }

    @GetMapping("/{id}")
    IncomeResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return IncomeResponse.from(service.getById(userId, id));
    }

    @PutMapping("/{id}")
    IncomeResponse update(@CurrentUserId UUID userId, @PathVariable UUID id,
            @Valid @RequestBody IncomeRequest request) {
        return IncomeResponse.from(service.update(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        service.delete(userId, id);
    }
}
