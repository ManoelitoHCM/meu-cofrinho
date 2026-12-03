package com.meucofrinho.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.auth.AuthDtos.LoginRequest;
import com.meucofrinho.auth.AuthDtos.RegisterRequest;
import com.meucofrinho.auth.AuthDtos.TokenResponse;
import com.meucofrinho.shared.UnauthorizedException;
import com.meucofrinho.user.User;
import com.meucofrinho.user.UserService;

/**
 * Fluxos de cadastro, login, renovação e logout.
 *
 * Refresh token com rotação: cada uso gera um token novo e revoga o anterior.
 * Se um token já revogado aparece de novo, alguém copiou o token; por segurança,
 * todas as sessões do usuário são encerradas.
 */
@Service
class AuthService {

    private static final String INVALID_REFRESH_TOKEN = "Sessão inválida ou expirada. Faça login novamente.";
    private static final int REFRESH_TOKEN_BYTES = 32;

    private final UserService userService;
    private final TokenService tokenService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtProperties properties;
    private final Clock clock;
    private final SecureRandom secureRandom = new SecureRandom();

    AuthService(UserService userService, TokenService tokenService,
            RefreshTokenRepository refreshTokenRepository, JwtProperties properties, Clock clock) {
        this.userService = userService;
        this.tokenService = tokenService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    TokenResponse register(RegisterRequest request) {
        User user = userService.register(request.name(), request.email(), request.password());
        return issueTokens(user.getId());
    }

    @Transactional
    TokenResponse login(LoginRequest request) {
        User user = userService.authenticate(request.email(), request.password())
                .orElseThrow(() -> new UnauthorizedException("E-mail ou senha inválidos."));
        return issueTokens(user.getId());
    }

    /** noRollbackFor: a revogação em massa por reuso precisa ser gravada mesmo lançando a exceção. */
    @Transactional(noRollbackFor = UnauthorizedException.class)
    TokenResponse refresh(String rawRefreshToken) {
        RefreshToken token = refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .orElseThrow(() -> new UnauthorizedException(INVALID_REFRESH_TOKEN));
        Instant now = clock.instant();

        if (token.isRevoked()) {
            refreshTokenRepository.revokeAllActiveByUserId(token.getUserId(), now);
            throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
        }
        if (token.isExpired(now)) {
            throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
        }

        token.revoke(now);
        return issueTokens(token.getUserId());
    }

    /** Idempotente: deslogar com token inexistente ou já revogado não é erro. */
    @Transactional
    void logout(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .ifPresent(token -> token.revoke(clock.instant()));
    }

    private TokenResponse issueTokens(UUID userId) {
        String rawRefreshToken = generateRefreshToken();
        Instant expiresAt = clock.instant().plus(properties.refreshTokenTtl());
        refreshTokenRepository.save(new RefreshToken(userId, hash(rawRefreshToken), expiresAt));

        return new TokenResponse(
                tokenService.issueAccessToken(userId),
                rawRefreshToken,
                "Bearer",
                properties.accessTokenTtl().toSeconds());
    }

    private String generateRefreshToken() {
        byte[] bytes = new byte[REFRESH_TOKEN_BYTES];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** SHA-256 basta aqui (e não bcrypt): o token já é aleatório e longo, não dá para adivinhar. */
    private static String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 not available", ex);
        }
    }
}
