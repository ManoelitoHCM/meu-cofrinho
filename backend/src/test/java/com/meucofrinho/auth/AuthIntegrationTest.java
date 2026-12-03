package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;
import com.meucofrinho.TestcontainersConfiguration;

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
