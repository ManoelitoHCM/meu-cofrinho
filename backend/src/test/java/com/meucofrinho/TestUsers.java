package com.meucofrinho;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

/** Atalho para os testes de integração: cria um usuário novo e devolve o header Authorization. */
public final class TestUsers {

    private TestUsers() {
    }

    public static String registerAndGetAuthorization(MockMvcTester mvc) throws Exception {
        String email = "user-" + UUID.randomUUID() + "@teste.com";
        MvcTestResult result = mvc.post().uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Teste\",\"email\":\"%s\",\"password\":\"senha-forte-123\"}".formatted(email))
                .exchange();
        String accessToken = JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
        return "Bearer " + accessToken;
    }

    public static String read(MvcTestResult result, String jsonPath) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), jsonPath);
    }
}
