package com.meucofrinho.auth;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.Hashes;
import com.meucofrinho.user.UserService;

/**
 * Recuperação de senha (D-206), nas recomendações da OWASP:
 * - a resposta é a mesma com e sem conta para o e-mail, para não revelar quem usa o app;
 * - o link leva um token aleatório de 256 bits, de uso único, que vale 30 minutos; o banco guarda só o hash;
 * - trocar a senha encerra todas as sessões, mas não desliga o MFA: quem tem só o e-mail não entra.
 */
@Service
class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    /** Pedidos por e-mail por hora: o link não vira um jeito de encher a caixa de alguém. */
    static final int MAX_REQUESTS_PER_EMAIL = 3;

    static final String INVALID_LINK = "Este link não vale mais: já foi usado, venceu ou foi trocado por outro. "
            + "Peça um novo em \"Esqueci minha senha\".";

    private final PasswordResetTokenRepository tokens;
    private final PasswordResetMailer mailer;
    private final UserService users;
    private final Sessions sessions;
    private final LoginAttemptLimiter loginAttempts;
    private final PasswordResetProperties properties;
    private final Clock clock;
    private final FixedWindowCounter requestsPerEmail;
    private final SecureRandom random = new SecureRandom();

    PasswordResetService(PasswordResetTokenRepository tokens, PasswordResetMailer mailer, UserService users,
            Sessions sessions, LoginAttemptLimiter loginAttempts, PasswordResetProperties properties, Clock clock) {
        this.tokens = tokens;
        this.mailer = mailer;
        this.users = users;
        this.sessions = sessions;
        this.loginAttempts = loginAttempts;
        this.properties = properties;
        this.clock = clock;
        this.requestsPerEmail = new FixedWindowCounter(Duration.ofHours(1), clock);
    }

    /** Sem conta para o e-mail, ou acima do limite de pedidos: não faz nada, e a resposta é a mesma. */
    @Transactional
    void request(String email) {
        if (!mailer.enabled()) {
            throw new PasswordResetUnavailableException();
        }
        if (requestsPerEmail.increment(email.trim().toLowerCase(Locale.ROOT)) > MAX_REQUESTS_PER_EMAIL) {
            log.warn("Pedidos de senha nova acima do limite para um e-mail");
            return;
        }
        users.findByEmail(email).ifPresent(user -> {
            // Um link por vez: pedir de novo invalida o anterior.
            tokens.deleteAllByUserId(user.getId());
            String token = newToken();
            tokens.save(new PasswordResetToken(user.getId(), Hashes.sha256Hex(token),
                    clock.instant().plus(properties.tokenTtl())));
            mailer.send(user.getEmail(), user.getName(), properties.webUrl() + "/redefinir-senha?token=" + token);
            log.info("Link de senha nova criado para o usuário {}", user.getId());
        });
    }

    @Transactional
    void confirm(String token, String newPassword) {
        PasswordResetToken reset = tokens.findByTokenHash(Hashes.sha256Hex(token))
                .filter(candidate -> candidate.isValidAt(clock.instant()))
                .orElseThrow(() -> new BusinessRuleException(INVALID_LINK));
        UUID userId = reset.getUserId();
        // Apaga antes de trocar: com o mesmo link em chamadas simultâneas, só uma acha o que apagar (D-231).
        if (tokens.deleteAllByUserId(userId) == 0) {
            throw new BusinessRuleException(INVALID_LINK);
        }
        users.changePassword(userId, newPassword);
        // Quem pediu o link pode estar fugindo de alguém que tem a senha antiga: todas as sessões caem.
        sessions.endOthers(userId, null);
        loginAttempts.reset(users.getById(userId).getEmail());
        log.info("Senha trocada pelo link de recuperação: usuário {}", userId);
    }

    /** Um minuto depois que a API sobe e a cada 24 horas, como a limpeza dos refresh tokens (D-140). */
    @Scheduled(initialDelay = 1, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    @Transactional
    void deleteExpired() {
        int deleted = tokens.deleteAllExpiredBefore(clock.instant());
        log.info("Links de senha nova vencidos apagados: {}", deleted);
    }

    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpiredCounts() {
        requestsPerEmail.removeExpired();
    }

    private String newToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
