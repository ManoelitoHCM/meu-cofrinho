package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.meucofrinho.TestcontainersConfiguration;

/**
 * Limite por IP em login, cadastro e recuperação de senha. Usa um limite pequeno (3) só nesta classe; os outros testes
 * rodam com o limite folgado do perfil dev. Cada teste usa um IP próprio (faixa de documentação 203.0.113.x).
 */
@SpringBootTest(properties = "app.security.rate-limit.max-requests=3")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AuthRateLimitIntegrationTest {

    private static final String LOGIN = "{\"email\":\"ninguem@teste.com\",\"password\":\"senha-errada-123\"}";

    @Autowired
    MockMvcTester mvc;

    /** E-mails diferentes a cada tentativa: o limite por e-mail não pegaria, o por IP pega. */
    @Test
    void shouldBlockIpAfterLimitEvenWithDifferentEmails() {
        for (int i = 0; i < 3; i++) {
            assertThat(loginFrom("203.0.113.10",
                    "{\"email\":\"pessoa%d@teste.com\",\"password\":\"senha-errada-123\"}".formatted(i)))
                    .hasStatus(401);
        }

        assertThat(loginFrom("203.0.113.10", LOGIN))
                .hasStatus(429)
                .bodyJson().extractingPath("$.title").isEqualTo("Muitas tentativas");
    }

    @Test
    void shouldCountEachIpSeparately() {
        for (int i = 0; i < 4; i++) {
            loginFrom("203.0.113.20", LOGIN);
        }

        assertThat(loginFrom("203.0.113.21", LOGIN)).hasStatus(401);
    }

    /** Também vale para o cadastro: ninguém cria contas em massa do mesmo IP. */
    @Test
    void shouldLimitRegistration() {
        for (int i = 0; i < 3; i++) {
            mvc.post().uri("/api/v1/auth/register")
                    .with(request -> withIp(request, "203.0.113.30"))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"Bot\",\"email\":\"\",\"password\":\"x\"}")
                    .exchange();
        }

        assertThat(mvc.post().uri("/api/v1/auth/register")
                .with(request -> withIp(request, "203.0.113.30"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Bot\",\"email\":\"bot@teste.com\",\"password\":\"senha-forte-123\"}"))
                .hasStatus(429);
    }

    /** E a recuperação de senha (D-206): nem tentar tokens, nem disparar links em massa. */
    @Test
    void shouldLimitPasswordReset() {
        for (int i = 0; i < 3; i++) {
            mvc.post().uri("/api/v1/auth/password-reset/confirm")
                    .with(request -> withIp(request, "203.0.113.40"))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"token\":\"chute-%d\",\"newPassword\":\"senha-forte-123\"}".formatted(i))
                    .exchange();
        }

        assertThat(mvc.post().uri("/api/v1/auth/password-reset/request")
                .with(request -> withIp(request, "203.0.113.40"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"alguem@teste.com\"}"))
                .hasStatus(429);
    }

    private MvcTestResult loginFrom(String ip, String json) {
        return mvc.post().uri("/api/v1/auth/login")
                .with(request -> withIp(request, ip))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .exchange();
    }

    private static org.springframework.mock.web.MockHttpServletRequest withIp(
            org.springframework.mock.web.MockHttpServletRequest request, String ip) {
        request.setRemoteAddr(ip);
        return request;
    }
}
