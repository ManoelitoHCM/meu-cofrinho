package com.meucofrinho.auth;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.auth.AuthDtos.LoginRequest;
import com.meucofrinho.auth.AuthDtos.RegisterRequest;
import com.meucofrinho.auth.AuthDtos.TokenResponse;
import com.meucofrinho.category.CategoryService;
import com.meucofrinho.shared.Hashes;
import com.meucofrinho.shared.TooManyRequestsException;
import com.meucofrinho.shared.UnauthorizedException;
import com.meucofrinho.user.User;
import com.meucofrinho.user.UserService;

/**
 * Fluxos de cadastro, login, renovação e logout.
 *
 * Refresh token com rotação: cada uso gera um token novo e revoga o anterior.
 * Se um token já revogado aparece de novo, alguém copiou o token; por segurança,
 * todas as sessões do usuário são encerradas.
 *
 * A sessão tem prazo máximo (refresh-token-ttl, 30 dias, contados do login): a renovação
 * troca o token, mas o novo herda o vencimento do anterior. Depois disso, login de novo.
 *
 * Os eventos de segurança vão para o log (login, falhas, bloqueios, reuso de token), sem senha,
 * token ou e-mail completo: o e-mail aparece mascarado (ma***@gmail.com).
 */
@Service
class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private static final String INVALID_REFRESH_TOKEN = "Sessão inválida ou expirada. Faça login novamente.";
    private static final int REFRESH_TOKEN_BYTES = 32;

    private final UserService userService;
    private final CategoryService categoryService;
    private final TokenService tokenService;
    private final MfaService mfaService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtProperties properties;
    private final LoginAttemptLimiter loginAttemptLimiter;
    private final RefreshRateLimiter refreshRateLimiter;
    private final Clock clock;
    private final SecureRandom secureRandom = new SecureRandom();

    AuthService(UserService userService, CategoryService categoryService, TokenService tokenService,
            MfaService mfaService, RefreshTokenRepository refreshTokenRepository, JwtProperties properties,
            LoginAttemptLimiter loginAttemptLimiter, RefreshRateLimiter refreshRateLimiter, Clock clock) {
        this.userService = userService;
        this.categoryService = categoryService;
        this.tokenService = tokenService;
        this.mfaService = mfaService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.properties = properties;
        this.loginAttemptLimiter = loginAttemptLimiter;
        this.refreshRateLimiter = refreshRateLimiter;
        this.clock = clock;
    }

    @Transactional
    TokenResponse register(RegisterRequest request) {
        User user = userService.register(request.name(), request.email(), request.password());
        categoryService.createDefaults(user.getId(), request.categories());
        log.info("Conta criada: usuário {}", user.getId());
        return issueTokens(user.getId(), UUID.randomUUID(), newSessionExpiry());
    }

    /**
     * Depois de 5 erros (senha ou código do MFA), o e-mail fica bloqueado por 15 minutos,
     * mesmo com tudo certo.
     */
    @Transactional
    TokenResponse login(LoginRequest request) {
        if (!loginAttemptLimiter.tryAcquire(request.email())) {
            log.warn("Login bloqueado por excesso de tentativas: {}", maskEmail(request.email()));
            throw new TooManyRequestsException("Muitas tentativas de login. Tente novamente em alguns minutos.");
        }

        User user = userService.authenticate(request.email(), request.password()).orElse(null);
        if (user == null) {
            log.warn("Login com e-mail ou senha inválidos: {}", maskEmail(request.email()));
            throw new UnauthorizedException("E-mail ou senha inválidos.");
        }

        if (mfaService.isEnabled(user.getId())) {
            // Senha certa sem código não conta como erro: é o primeiro passo normal de quem tem MFA.
            if (request.code() == null || request.code().isBlank()) {
                loginAttemptLimiter.release(request.email());
                throw new MfaRequiredException();
            }
            if (!mfaService.verifyLoginCode(user.getId(), request.code())) {
                log.warn("Login com código de verificação inválido: usuário {}", user.getId());
                throw new UnauthorizedException("Código de verificação inválido.");
            }
        }

        loginAttemptLimiter.reset(request.email());
        log.info("Login: usuário {}", user.getId());
        return issueTokens(user.getId(), UUID.randomUUID(), newSessionExpiry());
    }

    /** noRollbackFor: a revogação em massa por reuso precisa ser gravada mesmo lançando a exceção. */
    @Transactional(noRollbackFor = UnauthorizedException.class)
    TokenResponse refresh(String rawRefreshToken) {
        RefreshToken token = refreshTokenRepository.findByTokenHash(Hashes.sha256Hex(rawRefreshToken))
                .orElseThrow(() -> new UnauthorizedException(INVALID_REFRESH_TOKEN));
        Instant now = clock.instant();

        if (token.isRevoked()) {
            throw endSessionsAfterReuse(token.getUserId(), now);
        }
        if (token.isExpired(now)) {
            throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
        }
        // Antes de revogar: barrado, o token continua valendo e o app tenta de novo depois.
        refreshRateLimiter.check(token.getUserId());

        // Quem roubou o token pode usá-lo no mesmo instante que a pessoa: só uma das chamadas consegue
        // revogar, e a outra conta como reuso (D-231).
        if (refreshTokenRepository.revokeIfActive(token.getId(), now) == 0) {
            throw endSessionsAfterReuse(token.getUserId(), now);
        }
        // O token novo herda a sessão e o vencimento: renovar não estica a sessão além de 30 dias do login.
        return issueTokens(token.getUserId(), token.getSessionId(), token.getExpiresAt());
    }

    private UnauthorizedException endSessionsAfterReuse(UUID userId, Instant now) {
        int revoked = refreshTokenRepository.revokeAllActiveByUserId(userId, now);
        log.warn("Refresh token reutilizado (possível roubo): usuário {}, {} sessões encerradas", userId, revoked);
        return new UnauthorizedException(INVALID_REFRESH_TOKEN);
    }

    /** Idempotente: deslogar com token inexistente ou já revogado não é erro. */
    @Transactional
    void logout(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(Hashes.sha256Hex(rawRefreshToken))
                .ifPresent(token -> token.revoke(clock.instant()));
    }

    private Instant newSessionExpiry() {
        return clock.instant().plus(properties.refreshTokenTtl());
    }

    private TokenResponse issueTokens(UUID userId, UUID sessionId, Instant sessionExpiresAt) {
        String rawRefreshToken = generateRefreshToken();
        refreshTokenRepository.save(
                new RefreshToken(userId, sessionId, Hashes.sha256Hex(rawRefreshToken), sessionExpiresAt));

        return new TokenResponse(
                tokenService.issueAccessToken(userId, sessionId),
                rawRefreshToken,
                "Bearer",
                properties.accessTokenTtl().toSeconds());
    }

    private String generateRefreshToken() {
        byte[] bytes = new byte[REFRESH_TOKEN_BYTES];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** "maria@gmail.com" vira "ma***@gmail.com": dá para investigar um ataque sem expor o e-mail no log. */
    static String maskEmail(String email) {
        String trimmed = email == null ? "" : email.trim();
        int at = trimmed.indexOf('@');
        if (at < 0) {
            return "***";
        }
        String visible = trimmed.substring(0, Math.min(2, at));
        return visible + "***" + trimmed.substring(at);
    }
}
