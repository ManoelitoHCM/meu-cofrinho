package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

/**
 * API pública do módulo travel para o planejamento: quanto guardar por mês para cada meta em
 * andamento. O travel não conhece o planejamento; é o planejamento que pergunta (D-189).
 */
@Service
public class TravelQueries {

    /**
     * A parcela de uma meta e o último mês em que se guarda para ela (o mês antes da viagem).
     * Na meta dividida com o parceiro (shared), monthlyAmount é a parte de quem pergunta: a metade (D-190).
     */
    public record MonthlySaving(String goalName, BigDecimal monthlyAmount, YearMonth lastMonth, boolean shared) {
    }

    private final TravelGoalService service;

    TravelQueries(TravelGoalService service) {
        this.service = service;
    }

    /** As metas em andamento da pessoa e as que o parceiro dividiu com ela; atingidas e vencidas não pedem nada. */
    public List<MonthlySaving> monthlySavings(UUID userId) {
        return service.monthlySavings(userId);
    }
}
