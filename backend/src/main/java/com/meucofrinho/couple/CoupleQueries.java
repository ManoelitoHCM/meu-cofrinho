package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

/**
 * API pública do módulo couple para quem precisa saber o parceiro de alguém e a parte de cada um (as
 * metas de viagem do casal, D-190 e D-204). O parceiro sai sempre do vínculo de quem está logado, nunca
 * de um parâmetro.
 */
@Service
public class CoupleQueries {

    public record Partner(UUID id, String name) {
    }

    private final CoupleService service;
    private final SettlementService settlements;

    CoupleQueries(CoupleService service, SettlementService settlements) {
        this.service = service;
        this.settlements = settlements;
    }

    /** O parceiro, se o vínculo existe dos dois lados; vazio sem vínculo. */
    public Optional<Partner> partnerOf(UUID userId) {
        return service.partnerOf(userId);
    }

    /**
     * A fração da renda do casal que é da pessoa no mês (0,6000 = 60%), quando os dois aceitaram dividir
     * pela renda e os dois têm renda no mês. Vazio nos outros casos: a divisão é meio a meio.
     */
    public Optional<BigDecimal> incomeShareOf(UUID userId, YearMonth month) {
        return settlements.incomeShareOf(userId, month);
    }
}
