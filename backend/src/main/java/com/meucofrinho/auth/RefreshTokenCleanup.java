package com.meucofrinho.auth;

import java.time.Clock;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Apaga os refresh tokens já vencidos: um minuto depois que a API sobe e, daí em diante, a cada 24 horas.
 * Sem isso a tabela cresce para sempre. Tokens revogados mas ainda dentro da validade ficam: são eles que
 * permitem detectar reuso. Não usa horário fixo porque, no Azure, a API dorme quando ninguém usa (D-140)
 * e uma limpeza marcada para a madrugada quase nunca a encontraria acordada.
 */
@Component
class RefreshTokenCleanup {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenCleanup.class);

    private final RefreshTokenRepository repository;
    private final Clock clock;

    RefreshTokenCleanup(RefreshTokenRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Scheduled(initialDelay = 1, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    @Transactional
    void deleteExpired() {
        int deleted = repository.deleteAllExpiredBefore(clock.instant());
        log.info("Refresh tokens expirados apagados: {}", deleted);
    }
}
