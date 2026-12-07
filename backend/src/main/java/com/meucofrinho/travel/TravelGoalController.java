package com.meucofrinho.travel;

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
@RequestMapping("/api/v1/travel-goals")
class TravelGoalController {

    private final TravelGoalService service;

    TravelGoalController(TravelGoalService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<TravelGoalResponse> create(@CurrentUserId UUID userId,
            @Valid @RequestBody TravelGoalRequest request) {
        TravelGoalResponse goal = service.create(userId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(goal.id())
                .toUri();
        return ResponseEntity.created(location).body(goal);
    }

    /** A viagem mais próxima primeiro. */
    @GetMapping
    PageResponse<TravelGoalResponse> list(@CurrentUserId UUID userId,
            @ParameterObject @PageableDefault(sort = { "travelDate", "name" }) Pageable pageable) {
        return PageResponse.from(service.list(userId, pageable));
    }

    @GetMapping("/{id}")
    TravelGoalResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return service.get(userId, id);
    }

    @PutMapping("/{id}")
    TravelGoalResponse update(@CurrentUserId UUID userId, @PathVariable UUID id,
            @Valid @RequestBody TravelGoalRequest request) {
        return service.update(userId, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        service.delete(userId, id);
    }
}
