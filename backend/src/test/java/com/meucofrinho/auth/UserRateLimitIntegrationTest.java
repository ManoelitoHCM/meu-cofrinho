package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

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
 * Limite de chamadas por usuário nas rotas com login (D-177). Usa um limite pequeno (3) só nesta classe;
 * os outros testes rodam com o limite folgado do perfil dev.
 */
@SpringBootTest(properties = "app.security.user-rate-limit.max-requests=3")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class UserRateLimitIntegrationTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void shouldBlockUserAfterLimit() throws Exception {
        String token = register();
        for (int i = 0; i < 3; i++) {
            assertThat(cards(token)).hasStatusOk();
        }

        assertThat(cards(token))
                .hasStatus(429)
                .bodyJson().extractingPath("$.title").isEqualTo("Muitas tentativas");
    }

    /** Cada pessoa tem a sua contagem: um script numa conta não trava as outras. */
    @Test
    void shouldCountEachUserSeparately() throws Exception {
        String abuser = register();
        for (int i = 0; i < 4; i++) {
            cards(abuser);
        }

        assertThat(cards(register())).hasStatusOk();
    }

    private String register() throws Exception {
        MvcTestResult registration = mvc.post().uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Ana\",\"email\":\"limite-%s@teste.com\",\"password\":\"senha-forte-123\"}"
                        .formatted(UUID.randomUUID()))
                .exchange();
        return "Bearer " + JsonPath.read(registration.getResponse().getContentAsString(), "$.accessToken");
    }

    private MvcTestResult cards(String authorization) {
        return mvc.get().uri("/api/v1/cards").header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }
}
