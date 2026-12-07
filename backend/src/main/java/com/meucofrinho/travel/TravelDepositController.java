package com.meucofrinho.travel;

import java.net.URI;
import java.util.UUID;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.shared.PageResponse;

import jakarta.validation.Valid;

/** Aportes de uma meta. Toda rota confere antes que a pessoa pode ver a meta (dela ou dividida com ela). */
@RestController
@RequestMapping("/api/v1/travel-goals/{goalId}/deposits")
class TravelDepositController {

    private final TravelGoalService service;

    TravelDepositController(TravelGoalService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<TravelDepositResponse> create(@CurrentUserId UUID userId, @PathVariable UUID goalId,
            @Valid @RequestBody TravelDepositRequest request) {
        TravelDeposit deposit = service.addDeposit(userId, goalId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(deposit.getId())
                .toUri();
        return ResponseEntity.created(location).body(TravelDepositResponse.from(deposit, userId));
    }

    /** O aporte mais recente primeiro. */
    @GetMapping
    PageResponse<TravelDepositResponse> list(@CurrentUserId UUID userId, @PathVariable UUID goalId,
            @ParameterObject @PageableDefault(sort = { "depositDate", "createdAt" },
                    direction = Sort.Direction.DESC) Pageable pageable) {
        return PageResponse.from(service.listDeposits(userId, goalId, pageable)
                .map(deposit -> TravelDepositResponse.from(deposit, userId)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID goalId, @PathVariable UUID id) {
        service.deleteDeposit(userId, goalId, id);
    }
}
