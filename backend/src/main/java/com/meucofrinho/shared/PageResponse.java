package com.meucofrinho.shared;

import java.util.List;

import org.springframework.data.domain.Page;

/**
 * Formato fixo das listagens paginadas. Devolver o Page do Spring Data direto expõe
 * detalhes internos que mudam entre versões; este record é o contrato da API.
 */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {

    public static <T> PageResponse<T> from(Page<T> page) {
        return new PageResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages());
    }
}
