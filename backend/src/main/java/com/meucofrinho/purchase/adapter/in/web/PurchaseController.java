package com.meucofrinho.purchase.adapter.in.web;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.meucofrinho.purchase.application.PurchaseFilter;
import com.meucofrinho.purchase.application.PurchaseService;
import com.meucofrinho.purchase.domain.Purchase;
import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.shared.InvalidSortException;
import com.meucofrinho.shared.PageResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

/** Adaptador de entrada: traduz HTTP para chamadas do PurchaseService e o resultado para JSON. */
@RestController
@RequestMapping("/api/v1/purchases")
class PurchaseController {

    static final String IDEMPOTENCY_KEY = "Idempotency-Key";

    /** Campos aceitos em ?sort=. Qualquer outro responde 400. */
    private static final Set<String> SORTABLE = Set.of("purchaseDate", "totalAmount", "description");

    private final PurchaseService purchaseService;

    PurchaseController(PurchaseService purchaseService) {
        this.purchaseService = purchaseService;
    }

    /**
     * O header Idempotency-Key é opcional. O cliente gera um valor único (ex.: um UUID) por
     * tentativa de compra e o repete se precisar reenviar; a compra só é criada uma vez.
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<PurchaseResponse> create(@CurrentUserId UUID userId,
            @RequestHeader(name = IDEMPOTENCY_KEY, required = false) @Size(max = 100) String idempotencyKey,
            @Valid @RequestBody PurchaseRequest request) {
        Purchase purchase = purchaseService.create(userId, request.toDetails(), idempotencyKey);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(purchase.getId())
                .toUri();
        return ResponseEntity.created(location).body(PurchaseResponse.from(purchase));
    }

    /**
     * Mais recentes primeiro. Filtros opcionais: ?cardId=, ?categoryId= ou ?withoutCategory=true.
     * Ordenação: ?sort=purchaseDate, totalAmount ou description, com ,asc ou ,desc.
     */
    @GetMapping
    PageResponse<PurchaseSummaryResponse> list(@CurrentUserId UUID userId,
            @RequestParam(required = false) UUID cardId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @ParameterObject @PageableDefault(sort = "purchaseDate", direction = Sort.Direction.DESC) Pageable pageable) {
        var filter = new PurchaseFilter(cardId, categoryId, withoutCategory);
        return PageResponse.from(purchaseService.list(userId, filter, withStableSort(pageable))
                .map(PurchaseSummaryResponse::from));
    }

    @GetMapping("/{id}")
    PurchaseResponse get(@CurrentUserId UUID userId, @PathVariable UUID id) {
        return PurchaseResponse.from(purchaseService.getById(userId, id));
    }

    @PutMapping("/{id}")
    PurchaseResponse update(@CurrentUserId UUID userId, @PathVariable UUID id,
            @Valid @RequestBody PurchaseRequest request) {
        return PurchaseResponse.from(purchaseService.update(userId, id, request.toDetails()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @PathVariable UUID id) {
        purchaseService.delete(userId, id);
    }

    /**
     * Confere os campos de ordenação e acrescenta o id como desempate. Sem ele, compras com o
     * mesmo valor ou a mesma data podem trocar de lugar entre uma página e outra, e a rolagem
     * infinita repete ou pula itens. A descrição ignora maiúsculas e minúsculas.
     */
    private static Pageable withStableSort(Pageable pageable) {
        List<Sort.Order> orders = new ArrayList<>();
        for (Sort.Order order : pageable.getSort()) {
            if (!SORTABLE.contains(order.getProperty())) {
                throw new InvalidSortException(order.getProperty());
            }
            orders.add(order.getProperty().equals("description") ? order.ignoreCase() : order);
        }
        orders.add(Sort.Order.asc("id"));
        return PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(orders));
    }
}
