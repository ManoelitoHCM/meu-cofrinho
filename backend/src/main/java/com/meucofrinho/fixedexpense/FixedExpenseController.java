package com.meucofrinho.fixedexpense;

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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.shared.PageResponse;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/fixed-expenses")
class FixedExpenseController {

    private final FixedExpenseService service;

    FixedExpenseController(FixedExpenseService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<FixedExpenseResponse> create(@CurrentUserId UUID userId,
            @Valid @RequestBody FixedExpenseRequest request) {
        FixedExpense expense = service.create(userId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(expense.getId())
                .toUri();
        return ResponseEntity.created(location).body(FixedExpenseResponse.from(expense));
    }

    @GetMapping
    PageResponse<FixedExpenseResponse> list(@CurrentUserId UUID userId,
            @ParameterObject @PageableDefault(sort = "name") Pageable pageable) {
        return PageResponse.from(service.list(userId, pageable).map(FixedExpenseResponse::from));
    }

    @GetMapping("/{id}")
    FixedExpenseResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return FixedExpenseResponse.from(service.getById(userId, id));
    }

    @PutMapping("/{id}")
    FixedExpenseResponse update(@CurrentUserId UUID userId, @PathVariable UUID id,
            @Valid @RequestBody FixedExpenseRequest request) {
        return FixedExpenseResponse.from(service.update(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        service.delete(userId, id);
    }
}
