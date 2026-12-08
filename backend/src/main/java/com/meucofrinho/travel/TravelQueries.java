package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.meucofrinho.shared.MoneyUtils;

/**
 * API pública do módulo travel: para o planejamento, quanto guardar por mês para cada meta em
 * andamento (o travel não conhece o planejamento; é o planejamento que pergunta, D-189); para o
 * fechamento do mês, quanto a pessoa guardou (D-202).
 */
@Service
public class TravelQueries {

    /**
     * A parcela de uma meta e o último mês em que se guarda para ela (o mês antes da viagem).
     * Na meta dividida com o parceiro (shared), monthlyAmount é a parte de quem pergunta: a metade (D-190)
     * ou a proporção da renda, quando os dois aceitam (D-204).
     */
    public record MonthlySaving(String goalName, BigDecimal monthlyAmount, YearMonth lastMonth, boolean shared) {
    }

    private final TravelGoalService service;
    private final TravelDepositRepository deposits;

    TravelQueries(TravelGoalService service, TravelDepositRepository deposits) {
        this.service = service;
        this.deposits = deposits;
    }

    /** As metas em andamento da pessoa e as que o parceiro dividiu com ela; atingidas e vencidas não pedem nada. */
    public List<MonthlySaving> monthlySavings(UUID userId) {
        return service.monthlySavings(userId);
    }

    /** Os aportes que a pessoa fez no mês, em qualquer meta (as dela e as divididas com ela). */
    public BigDecimal depositedIn(UUID userId, YearMonth month) {
        return MoneyUtils.normalize(deposits.sumByUserBetween(userId, month.atDay(1), month.atEndOfMonth()));
    }
}
