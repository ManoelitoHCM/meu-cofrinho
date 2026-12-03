package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

/**
 * @WebMvcTest sobe só a camada web (controllers e advices), sem banco.
 * Um controller de mentira, só deste teste, lança cada tipo de erro.
 */
@WebMvcTest
@Import(GlobalExceptionHandlerTest.FakeController.class)
class GlobalExceptionHandlerTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void shouldReturn404WhenResourceNotFound() {
        assertThat(mvc.get().uri("/test/not-found"))
                .hasStatus(404)
                .bodyJson()
                .extractingPath("$.title").isEqualTo("Recurso não encontrado");
    }

    @Test
    void shouldReturn422WhenBusinessRuleIsViolated() {
        assertThat(mvc.get().uri("/test/business-rule"))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.detail").isEqualTo("Máximo de 24 parcelas");
    }

    @Test
    void shouldReturn400WithInvalidFields() {
        assertThat(mvc.post().uri("/test/validation")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"\", \"amount\": -5}"))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.errors").asMap().containsOnlyKeys("name", "amount");
    }

    @Test
    void shouldNotLeakInternalDetailsOnUnexpectedError() {
        assertThat(mvc.get().uri("/test/bug"))
                .hasStatus(500)
                .bodyJson()
                .extractingPath("$.detail").isEqualTo("Ocorreu um erro inesperado. Tente novamente.");
    }

    record FakeRequest(@NotBlank String name, @Positive int amount) {
    }

    @RestController
    static class FakeController {

        @GetMapping("/test/not-found")
        void notFound() {
            throw new ResourceNotFoundException("Cartão 42 não encontrado");
        }

        @GetMapping("/test/business-rule")
        void businessRule() {
            throw new BusinessRuleException("Máximo de 24 parcelas");
        }

        @PostMapping("/test/validation")
        void validation(@Valid @RequestBody FakeRequest request) {
        }

        @GetMapping("/test/bug")
        void bug() {
            throw new IllegalStateException("senha do banco: 123");
        }
    }
}
