package com.meucofrinho.auth;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Encerra sessões depois de uma mudança de segurança na conta (ligar ou desligar o MFA, trocar a senha).
 * Quem roubou uma sessão perde o acesso; o aparelho de quem fez a mudança continua logado (D-174).
 */
@Component
class Sessions {

    private static final Logger log = LoggerFactory.getLogger(Sessions.class);

    private final RefreshTokenRepository refreshTokenRepository;

    Sessions(RefreshTokenRepository refreshTokenRepository) {
        this.refreshTokenRepository = refreshTokenRepository;
    }

    /**
     * Encerra todas as sessões do usuário, menos a atual. Os outros aparelhos voltam para o login
     * quando o access token deles vencer (até 15 minutos). Sem a sessão atual, encerra todas.
     * Roda dentro da transação de quem chama.
     *
     * Apaga os tokens em vez de revogar: um token revogado que aparece de novo dispara a detecção de
     * reuso, que derrubaria também a sessão atual. Apagado, o outro aparelho só recebe "sessão inválida".
     */
    void endOthers(UUID userId, String currentSessionId) {
        UUID current = parse(currentSessionId);
        int deleted = current == null
                ? refreshTokenRepository.deleteAllByUserId(userId)
                : refreshTokenRepository.deleteOtherSessions(userId, current);
        log.info("Usuário {}: {} refresh tokens de outras sessões apagados por mudança de segurança", userId, deleted);
    }

    private static UUID parse(String sessionId) {
        if (sessionId == null) {
            return null;
        }
        try {
            return UUID.fromString(sessionId);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
