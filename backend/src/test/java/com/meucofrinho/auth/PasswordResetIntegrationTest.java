package com.meucofrinho.auth;

import static com.meucofrinho.TestUsers.read;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.meucofrinho.Simultaneous;
import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.Hashes;

/**
 * Recuperação de senha (D-206). No perfil dev o link vai para o log (DevPasswordResetMailer); os testes
 * leem o link de lá, como a pessoa leria no e-mail.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ExtendWith(OutputCaptureExtension.class)
class PasswordResetIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";
    private static final String NEW_PASSWORD = "outra-senha-456";
    private static final Pattern LINK = Pattern.compile("/redefinir-senha\\?token=([A-Za-z0-9_-]{43})");

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void shouldChangeThePasswordWithTheLinkOnlyOnce(CapturedOutput output) throws Exception {
        String email = newEmail();
        String refreshToken = read(register(email), "$.refreshToken");

        String token = requestLink(email, output);
        assertThat(confirm(token, NEW_PASSWORD)).hasStatus(204);

        assertThat(login(email, PASSWORD)).hasStatus(401);
        assertThat(login(email, NEW_PASSWORD)).hasStatusOk();
        // As sessões abertas com a senha antiga caem.
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(refreshToken))).hasStatus(401);
        // Uso único.
        assertThat(confirm(token, "mais-uma-senha-789")).hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo(PasswordResetService.INVALID_LINK);
    }

    /** Uso único também para chamadas simultâneas (D-231). */
    @Test
    void shouldAcceptTheLinkOnlyOnceEvenAtTheSameTime(CapturedOutput output) throws Exception {
        String email = newEmail();
        register(email);
        String token = requestLink(email, output);

        assertThat(Simultaneous.statuses(6, i -> confirm(token, "senha-nova-" + i))).containsOnlyOnce(204);
    }

    @Test
    void shouldAnswerTheSameWithoutAnAccount(CapturedOutput output) {
        int before = output.getOut().length();

        assertThat(post("/api/v1/auth/password-reset/request", body("ninguem-" + UUID.randomUUID() + "@teste.com")))
                .hasStatus(204);
        assertThat(LINK.matcher(output.getOut().substring(before)).find()).isFalse();
    }

    @Test
    void shouldKeepOnlyTheNewestLink(CapturedOutput output) throws Exception {
        String email = newEmail();
        register(email);

        String first = requestLink(email, output);
        String second = requestLink(email, output);

        assertThat(confirm(first, NEW_PASSWORD)).hasStatus(422);
        assertThat(confirm(second, NEW_PASSWORD)).hasStatus(204);
    }

    @Test
    void shouldRefuseAnExpiredLinkAndStoreOnlyTheHash(CapturedOutput output) throws Exception {
        String email = newEmail();
        register(email);
        String token = requestLink(email, output);

        String stored = jdbc.queryForObject("select t.token_hash from password_reset_tokens t "
                + "join users u on u.id = t.user_id where u.email = ?", String.class, email);
        assertThat(stored).isEqualTo(Hashes.sha256Hex(token)).isNotEqualTo(token);

        jdbc.update("update password_reset_tokens set expires_at = now() - interval '1 minute' where token_hash = ?",
                stored);
        assertThat(confirm(token, NEW_PASSWORD)).hasStatus(422);
        assertThat(login(email, PASSWORD)).hasStatusOk();
    }

    @Test
    void shouldLimitTheLinksPerEmail(CapturedOutput output) throws Exception {
        String email = newEmail();
        register(email);
        int before = output.getOut().length();

        for (int i = 0; i < PasswordResetService.MAX_REQUESTS_PER_EMAIL + 2; i++) {
            assertThat(post("/api/v1/auth/password-reset/request", body(email))).hasStatus(204);
        }

        Matcher links = LINK.matcher(output.getOut().substring(before));
        int count = 0;
        while (links.find()) {
            count++;
        }
        assertThat(count).isEqualTo(PasswordResetService.MAX_REQUESTS_PER_EMAIL);
    }

    @Test
    void shouldValidateTheNewPasswordAndTheToken() {
        assertThat(confirm("qualquer-coisa", "curta")).hasStatus(400);
        assertThat(confirm("x".repeat(101), NEW_PASSWORD)).hasStatus(400);
        assertThat(confirm("token-que-nao-existe", NEW_PASSWORD)).hasStatus(422);
        assertThat(post("/api/v1/auth/password-reset/request", body("nao-e-email"))).hasStatus(400);
    }

    private String requestLink(String email, CapturedOutput output) {
        int before = output.getOut().length();
        assertThat(post("/api/v1/auth/password-reset/request", body(email))).hasStatus(204);
        Matcher link = LINK.matcher(output.getOut().substring(before));
        assertThat(link.find()).as("link no log").isTrue();
        return link.group(1);
    }

    private MvcTestResult confirm(String token, String newPassword) {
        return post("/api/v1/auth/password-reset/confirm",
                "{\"token\":\"%s\",\"newPassword\":\"%s\"}".formatted(token, newPassword));
    }

    private MvcTestResult register(String email) {
        return post("/api/v1/auth/register",
                "{\"name\":\"Teste\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD));
    }

    private MvcTestResult login(String email, String password) {
        return post("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private static String body(String email) {
        return "{\"email\":\"%s\"}".formatted(email);
    }

    private static String newEmail() {
        return "reset-" + UUID.randomUUID() + "@teste.com";
    }
}
