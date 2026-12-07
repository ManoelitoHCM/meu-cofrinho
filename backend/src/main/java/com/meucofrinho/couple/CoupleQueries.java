package com.meucofrinho.couple;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

/**
 * API pública do módulo couple para quem precisa saber o parceiro de alguém (as metas de viagem do
 * casal, D-190). O parceiro sai sempre do vínculo de quem está logado, nunca de um parâmetro.
 */
@Service
public class CoupleQueries {

    public record Partner(UUID id, String name) {
    }

    private final CoupleService service;

    CoupleQueries(CoupleService service) {
        this.service = service;
    }

    /** O parceiro, se o vínculo existe dos dois lados; vazio sem vínculo. */
    public Optional<Partner> partnerOf(UUID userId) {
        return service.partnerOf(userId);
    }
}
