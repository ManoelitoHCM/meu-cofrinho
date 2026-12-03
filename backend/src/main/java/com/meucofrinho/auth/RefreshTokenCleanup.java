package com.meucofrinho.auth;

import java.time.Clock;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Apaga, toda madrugada, os refresh tokens já vencidos. Sem isso a tabela cresce para sempre.
 * Tokens revogados mas ainda dentro da validade ficam: são eles que permitem detectar reuso.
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

    @Scheduled(cron = "0 30 3 * * *", zone = "America/Sao_Paulo")
    @Transactional
    void deleteExpired() {
        int deleted = repository.deleteAllExpiredBefore(clock.instant());
        log.info("Refresh tokens expirados apagados: {}", deleted);
    }
}
