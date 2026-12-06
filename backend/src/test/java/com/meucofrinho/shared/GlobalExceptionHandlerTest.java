package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * @WebMvcTest sobe só a camada web (controllers e advices), sem banco.
 * Um controller de mentira, só deste teste, lança cada tipo de erro.
 * controllers = ... limita o teste a esse controller (sem ele, subiria também AuthController e
 * UserController, que precisam de beans que este teste não carrega).
 * addFilters = false desliga o Spring Security: aqui o foco é só o formato dos erros.
 * excludeFilters tira os beans web do módulo auth (o interceptor de limite por IP e a configuração
 * dele), que a fatia web carregaria e que dependem de configuração e do Clock.
 */
@WebMvcTest(controllers = GlobalExceptionHandlerTest.FakeController.class,
        excludeFilters = @Filter(type = FilterType.REGEX, pattern = "com\\.meucofrinho\\.auth\\..*"))
@AutoConfigureMockMvc(addFilters = false)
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
    void shouldReturn401WhenUnauthorized() {
        assertThat(mvc.get().uri("/test/unauthorized"))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.title").isEqualTo("Não autorizado");
    }

    @Test
    void shouldReturn409OnConflict() {
        assertThat(mvc.get().uri("/test/conflict"))
                .hasStatus(409)
                .bodyJson()
                .extractingPath("$.detail").isEqualTo("E-mail já cadastrado.");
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

    /** Com @Size no header, o Spring valida o método inteiro; o formato da resposta tem de ser o mesmo. */
    @Test
    void shouldReturn400WithInvalidFieldsWhenMethodValidationIsActive() {
        assertThat(mvc.post().uri("/test/method-validation")
                .header("X-Code", "longo-demais")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"\", \"amount\": 1}"))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.errors").asMap().containsOnlyKeys("name", "code");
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

        @GetMapping("/test/unauthorized")
        void unauthorized() {
            throw new UnauthorizedException("E-mail ou senha inválidos.");
        }

        @GetMapping("/test/conflict")
        void conflict() {
            throw new ConflictException("E-mail já cadastrado.");
        }

        @GetMapping("/test/business-rule")
        void businessRule() {
            throw new BusinessRuleException("Máximo de 24 parcelas");
        }

        @PostMapping("/test/validation")
        void validation(@Valid @RequestBody FakeRequest request) {
        }

        @PostMapping("/test/method-validation")
        void methodValidation(@RequestHeader("X-Code") @Size(max = 3) String code,
                @Valid @RequestBody FakeRequest request) {
        }

        @GetMapping("/test/bug")
        void bug() {
            throw new IllegalStateException("senha do banco: 123");
        }
    }
}
