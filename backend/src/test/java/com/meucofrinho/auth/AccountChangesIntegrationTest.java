package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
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

/** Troca de nome, e-mail e senha pela própria pessoa (D-179). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AccountChangesIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";
    private static final String NEW_PASSWORD = "outra-senha-456";

    @Autowired
    MockMvcTester mvc;

    private String email;
    private String authorization;
    private String refreshToken;

    @BeforeEach
    void registerUser() throws Exception {
        email = "troca-" + UUID.randomUUID() + "@teste.com";
        MvcTestResult registration = post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD), null);
        authorization = "Bearer " + read(registration, "$.accessToken");
        refreshToken = read(registration, "$.refreshToken");
    }

    @Test
    void shouldChangeNameWithoutPassword() {
        assertThat(put("/api/v1/account/name", "{\"name\":\"  Ana Maria  \"}"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.name").isEqualTo("Ana Maria");
        assertThat(me()).bodyJson().extractingPath("$.name").isEqualTo("Ana Maria");
    }

    @Test
    void shouldValidateName() {
        assertThat(put("/api/v1/account/name", "{\"name\":\" \"}")).hasStatus(400);
        assertThat(put("/api/v1/account/name", "{\"name\":\"%s\"}".formatted("a".repeat(101)))).hasStatus(400);
    }

    /** O e-mail é o login: sem a senha, quem pegou a sessão tomaria a conta. */
    @Test
    void shouldRequirePasswordToChangeEmail() {
        String newEmail = "nova-" + UUID.randomUUID() + "@teste.com";

        assertThat(put("/api/v1/account/email", emailJson(newEmail, "senha-errada-123")))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Senha incorreta.");
        assertThat(me()).bodyJson().extractingPath("$.email").isEqualTo(email);
    }

    @Test
    void shouldChangeEmailAndLoginWithTheNewOne() throws Exception {
        String otherDevice = read(login(email, PASSWORD), "$.refreshToken");
        String newEmail = "nova-" + UUID.randomUUID() + "@teste.com";

        assertThat(put("/api/v1/account/email", emailJson(newEmail.toUpperCase(), PASSWORD)))
                .hasStatusOk()
                .bodyJson().extractingPath("$.email").isEqualTo(newEmail);

        assertThat(login(newEmail, PASSWORD)).hasStatusOk();
        assertThat(login(email, PASSWORD)).hasStatus(401);
        assertThat(refresh(otherDevice)).hasStatus(401);
        assertThat(refresh(refreshToken)).hasStatusOk();
    }

    /** Tentativas erradas no login público não podem trancar o usuário logado nas confirmações de conta. */
    @Test
    void shouldNotBlockPasswordConfirmationWhenPublicLoginIsLockedOut() {
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            assertThat(login(email, "senha-errada-123")).hasStatus(401);
        }
        assertThat(login(email, PASSWORD)).hasStatus(429);

        assertThat(put("/api/v1/account/password", passwordJson(PASSWORD, NEW_PASSWORD))).hasStatus(204);
    }

    @Test
    void shouldRefuseEmailOfAnotherAccount() throws Exception {
        String other = "outra-" + UUID.randomUUID() + "@teste.com";
        post("/api/v1/auth/register",
                "{\"name\":\"Bia\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(other, PASSWORD), null);

        assertThat(put("/api/v1/account/email", emailJson(other, PASSWORD)))
                .hasStatus(409)
                .bodyJson().extractingPath("$.detail").isEqualTo("E-mail já cadastrado.");
    }

    @Test
    void shouldRequireCurrentPasswordToChangePassword() {
        assertThat(put("/api/v1/account/password", passwordJson("senha-errada-123", NEW_PASSWORD)))
                .hasStatus(403);
        assertThat(login(email, PASSWORD)).hasStatusOk();
    }

    /** Quem troca a senha por desconfiar de vazamento espera que os outros aparelhos saiam (D-179). */
    @Test
    void shouldChangePasswordAndEndOtherSessions() throws Exception {
        String otherDevice = read(login(email, PASSWORD), "$.refreshToken");

        assertThat(put("/api/v1/account/password", passwordJson(PASSWORD, NEW_PASSWORD))).hasStatus(204);

        assertThat(login(email, PASSWORD)).hasStatus(401);
        assertThat(login(email, NEW_PASSWORD)).hasStatusOk();
        assertThat(refresh(otherDevice)).hasStatus(401);
        assertThat(refresh(refreshToken)).hasStatusOk();
    }

    @Test
    void shouldValidateNewPassword() {
        assertThat(put("/api/v1/account/password", passwordJson(PASSWORD, "curta"))).hasStatus(400);
        // "ç" ocupa 2 bytes: 40 deles passam dos 72 bytes do bcrypt.
        assertThat(put("/api/v1/account/password", passwordJson(PASSWORD, "ç".repeat(40)))).hasStatus(400);
        assertThat(put("/api/v1/account/password", passwordJson(PASSWORD, PASSWORD)))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("A senha nova precisa ser diferente da atual.");
    }

    private static String emailJson(String newEmail, String password) {
        return "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(newEmail, password);
    }

    private static String passwordJson(String current, String next) {
        return "{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(current, next);
    }

    private MvcTestResult me() {
        return mvc.get().uri("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult login(String loginEmail, String password) {
        return post("/api/v1/auth/login",
                "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(loginEmail, password), null);
    }

    private MvcTestResult refresh(String token) {
        return post("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(token), null);
    }

    private MvcTestResult put(String uri, String json) {
        return mvc.put().uri(uri)
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .exchange();
    }

    private MvcTestResult post(String uri, String json, String authorizationHeader) {
        var request = mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json);
        if (authorizationHeader != null) {
            request.header(HttpHeaders.AUTHORIZATION, authorizationHeader);
        }
        return request.exchange();
    }

    private static String read(MvcTestResult result, String jsonPath) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), jsonPath);
    }
}
