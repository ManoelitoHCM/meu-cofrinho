package com.meucofrinho.card;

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
@RequestMapping("/api/v1/cards")
class CardController {

    private final CardService cardService;

    CardController(CardService cardService) {
        this.cardService = cardService;
    }

    /** 201 Created + header Location com a URL do recurso novo, como manda o padrão REST. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<CardResponse> create(@CurrentUserId UUID userId, @Valid @RequestBody CardRequest request) {
        Card card = cardService.create(userId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(card.getId())
                .toUri();
        return ResponseEntity.created(location).body(CardResponse.from(card));
    }

    /** Aceita ?page=0&size=20&sort=name,asc. Sem sort, ordena por nome. */
    @GetMapping
    PageResponse<CardResponse> list(@CurrentUserId UUID userId, @ParameterObject @PageableDefault(sort = "name") Pageable pageable) {
        return PageResponse.from(cardService.list(userId, pageable).map(CardResponse::from));
    }

    @GetMapping("/{id}")
    CardResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return CardResponse.from(cardService.getById(userId, id));
    }

    @PutMapping("/{id}")
    CardResponse update(@CurrentUserId UUID userId, @PathVariable UUID id, @Valid @RequestBody CardRequest request) {
        return CardResponse.from(cardService.update(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        cardService.delete(userId, id);
    }
}
