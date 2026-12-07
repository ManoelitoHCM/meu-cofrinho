package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;
import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.Hashes;

/**
 * Testa os fluxos de ponta a ponta: HTTP -> Spring Security -> controller -> banco real.
 * Cada teste usa um e-mail novo, porque o banco é compartilhado entre os testes.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AuthIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void shouldRegisterAndAccessProtectedEndpoint() throws Exception {
        String email = uniqueEmail();
        MvcTestResult registration = register(email);

        assertThat(registration).hasStatus(201);
        String accessToken = read(registration, "$.accessToken");

        assertThat(mvc.get().uri("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.email").isEqualTo(email);
    }

    @Test
    void shouldStoreEmailInLowerCase() throws Exception {
        String email = uniqueEmail();
        register(email.toUpperCase());

        assertThat(login(email, PASSWORD)).hasStatusOk();
    }

    @Test
    void shouldRejectDuplicateEmail() throws Exception {
        String email = uniqueEmail();
        register(email);

        assertThat(register(email)).hasStatus(409);
    }

    @Test
    void shouldRejectShortPassword() {
        assertThat(post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"123\"}".formatted(uniqueEmail())))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.errors.password").isNotNull();
    }

    /**
     * 40 "ç" são 40 caracteres (passa no @Size), mas 80 bytes: o bcrypt recusa mais de 72.
     * Antes do @MaxUtf8Bytes isso virava erro 500; agora é 400 apontando o campo.
     */
    @Test
    void shouldRejectPasswordLongerThan72Bytes() {
        assertThat(post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(uniqueEmail(), "ç".repeat(40))))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.errors.password").isNotNull();
    }

    @Test
    void shouldAcceptAccentedPasswordWithin72Bytes() throws Exception {
        String email = uniqueEmail();
        String password = "ação".repeat(9); // 36 caracteres, 54 bytes

        assertThat(post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)))
                .hasStatus(201);
        assertThat(login(email, password)).hasStatusOk();
    }

    @Test
    void shouldRejectWrongPasswordWithoutRevealingWhichFieldFailed() throws Exception {
        String email = uniqueEmail();
        register(email);

        assertThat(login(email, "senha-errada-123"))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.detail").isEqualTo("E-mail ou senha inválidos.");
        assertThat(login(uniqueEmail(), PASSWORD))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.detail").isEqualTo("E-mail ou senha inválidos.");
    }

    @Test
    void shouldBlockLoginAfterTooManyFailures() throws Exception {
        String email = uniqueEmail();
        register(email);

        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            assertThat(login(email, "senha-errada-123")).hasStatus(401);
        }

        // Bloqueado: nem a senha certa entra até a janela de 15 minutos passar.
        assertThat(login(email, PASSWORD))
                .hasStatus(429)
                .bodyJson().extractingPath("$.title").isEqualTo("Muitas tentativas");
    }

    @Test
    void shouldResetFailureCountAfterSuccessfulLogin() throws Exception {
        String email = uniqueEmail();
        register(email);

        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES - 1; i++) {
            login(email, "senha-errada-123");
        }
        assertThat(login(email, PASSWORD)).hasStatusOk();
        assertThat(login(email, "senha-errada-123")).hasStatus(401);
        assertThat(login(email, PASSWORD)).hasStatusOk();
    }

    @Test
    void shouldReturn401ProblemDetailWithoutToken() {
        assertThat(mvc.get().uri("/api/v1/users/me"))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.title").isEqualTo("Não autenticado");
    }

    @Test
    void shouldReturn401WithInvalidToken() {
        assertThat(mvc.get().uri("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer token-falso"))
                .hasStatus(401);
    }

    @Test
    void shouldRotateRefreshToken() throws Exception {
        String firstRefresh = read(register(uniqueEmail()), "$.refreshToken");

        MvcTestResult renewed = refresh(firstRefresh);
        assertThat(renewed).hasStatusOk();
        String secondRefresh = read(renewed, "$.refreshToken");

        assertThat(secondRefresh).isNotEqualTo(firstRefresh);
        assertThat(refresh(secondRefresh)).hasStatusOk();
    }

    /** Renovar troca o token, mas não estica a sessão: o novo vence junto com o do login. */
    @Test
    void shouldKeepSessionExpiryWhenRotating() throws Exception {
        String firstRefresh = read(register(uniqueEmail()), "$.refreshToken");
        String secondRefresh = read(refresh(firstRefresh), "$.refreshToken");
        String thirdRefresh = read(refresh(secondRefresh), "$.refreshToken");

        Instant loginExpiry = expiryOf(firstRefresh);
        assertThat(loginExpiry).isAfter(Instant.now().plus(Duration.ofDays(29)));
        assertThat(expiryOf(secondRefresh)).isEqualTo(loginExpiry);
        assertThat(expiryOf(thirdRefresh)).isEqualTo(loginExpiry);
    }

    /** O access token leva a sessão ("sid"); renovar continua na mesma sessão, e cada login abre outra (D-174). */
    @Test
    void shouldKeepSessionIdWhenRotating() throws Exception {
        String email = uniqueEmail();
        MvcTestResult registration = register(email);
        String session = sessionOf(read(registration, "$.accessToken"));

        assertThat(session).isNotBlank();
        assertThat(sessionOf(read(refresh(read(registration, "$.refreshToken")), "$.accessToken"))).isEqualTo(session);
        assertThat(sessionOf(read(login(email, PASSWORD), "$.accessToken"))).isNotEqualTo(session);
    }

    /** Renovar em loop grava um refresh token por vez: depois de 20 em 15 minutos, a API recusa (D-177). */
    @Test
    void shouldLimitRefreshesPerUser() throws Exception {
        String token = read(register(uniqueEmail()), "$.refreshToken");
        for (int i = 0; i < RefreshRateLimiter.MAX_REFRESHES; i++) {
            MvcTestResult renewed = refresh(token);
            assertThat(renewed).hasStatusOk();
            token = read(renewed, "$.refreshToken");
        }

        assertThat(refresh(token)).hasStatus(429);
        // Barrado, o token não foi gasto: não conta como reuso e vale de novo quando a janela vencer.
        assertThat(jdbc.queryForObject("select revoked_at is null from refresh_tokens where token_hash = ?",
                Boolean.class, Hashes.sha256Hex(token))).isTrue();
    }

    @Test
    void shouldRevokeAllSessionsWhenOldRefreshTokenIsReused() throws Exception {
        String stolen = read(register(uniqueEmail()), "$.refreshToken");
        String legitimate = read(refresh(stolen), "$.refreshToken");

        // O token antigo aparece de novo: sinal de que foi copiado.
        assertThat(refresh(stolen)).hasStatus(401);
        // Por segurança, o token legítimo também deixou de valer.
        assertThat(refresh(legitimate)).hasStatus(401);
    }

    @Test
    void shouldRevokeRefreshTokenOnLogout() throws Exception {
        String refreshToken = read(register(uniqueEmail()), "$.refreshToken");

        assertThat(post("/api/v1/auth/logout", refreshBody(refreshToken))).hasStatus(204);
        assertThat(refresh(refreshToken)).hasStatus(401);
    }

    @Test
    void shouldListSuggestedCategoriesWithoutToken() {
        assertThat(mvc.get().uri("/api/v1/categories/defaults"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[0]").isEqualTo(
                        Map.of("key", "SUPERMARKET", "name", "Supermercado", "color", "#1F8A5B"));
    }

    @Test
    void shouldCreateChosenCategoriesOnRegistration() throws Exception {
        MvcTestResult registration = post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\",\"categories\":[\"RENT\",\"PHONE\",\"RENT\"]}"
                        .formatted(uniqueEmail(), PASSWORD));
        assertThat(registration).hasStatus(201);
        String accessToken = read(registration, "$.accessToken");

        assertThat(mvc.get().uri("/api/v1/categories").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.content[*].name").asArray().containsExactly("Aluguel", "Celular");
    }

    @Test
    void shouldRegisterWithoutCategoriesWhenNoneChosen() throws Exception {
        String accessToken = read(register(uniqueEmail()), "$.accessToken");

        assertThat(mvc.get().uri("/api/v1/categories").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.content").asArray().isEmpty();
    }

    @Test
    void shouldRejectUnknownSuggestedCategory() {
        assertThat(post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\",\"categories\":[\"NOPE\"]}"
                        .formatted(uniqueEmail(), PASSWORD)))
                .hasStatus(400);
    }

    private MvcTestResult register(String email) {
        return post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD));
    }

    private MvcTestResult login(String email, String password) {
        return post("/api/v1/auth/login",
                "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    private MvcTestResult refresh(String refreshToken) {
        return post("/api/v1/auth/refresh", refreshBody(refreshToken));
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private Instant expiryOf(String refreshToken) {
        return jdbc.queryForObject("select expires_at from refresh_tokens where token_hash = ?",
                Timestamp.class, Hashes.sha256Hex(refreshToken)).toInstant();
    }

    /** O "sid" do payload do JWT (a parte do meio, em Base64 URL). */
    private static String sessionOf(String accessToken) {
        String payload = new String(Base64.getUrlDecoder().decode(accessToken.split("\\.")[1]), StandardCharsets.UTF_8);
        return JsonPath.read(payload, "$.sid");
    }

    private static String refreshBody(String refreshToken) {
        return "{\"refreshToken\":\"%s\"}".formatted(refreshToken);
    }

    private static String read(MvcTestResult result, String jsonPath) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), jsonPath);
    }

    private static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + "@teste.com";
    }
}
