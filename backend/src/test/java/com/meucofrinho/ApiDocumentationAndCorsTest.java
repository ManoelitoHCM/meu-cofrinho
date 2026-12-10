package com.meucofrinho;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ApiDocumentationAndCorsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void shouldPublishOpenApiDocumentWithoutToken() {
        assertThat(mvc.get().uri("/v3/api-docs"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.info.title").isEqualTo("Cabe no Cartão API");
    }

    @Test
    void shouldDocumentEndpointsAndBearerAuth() {
        var docs = assertThat(mvc.get().uri("/v3/api-docs")).bodyJson();

        docs.extractingPath("$.paths['/api/v1/purchases']").isNotNull();
        docs.extractingPath("$.paths['/api/v1/invoices/projection']").isNotNull();
        docs.extractingPath("$.components.securitySchemes.bearerAuth.scheme").isEqualTo("bearer");
    }

    /** Nomes únicos e respostas em JSON: é o que deixa o cliente TypeScript gerado limpo e tipado. */
    @Test
    void shouldUseUniqueOperationIdsAndJsonResponses() {
        var docs = assertThat(mvc.get().uri("/v3/api-docs")).bodyJson();

        docs.extractingPath("$.paths['/api/v1/cards'].post.operationId").isEqualTo("cardCreate");
        docs.extractingPath("$.paths['/api/v1/purchases'].post.operationId").isEqualTo("purchaseCreate");
        docs.extractingPath("$.paths['/api/v1/auth/login'].post.operationId").isEqualTo("authLogin");
        docs.extractingPath("$.paths['/api/v1/account'].delete.operationId").isEqualTo("accountDelete");
        docs.extractingPath("$.paths['/api/v1/account/mfa/setup'].post.operationId").isEqualTo("mfaSetup");
        docs.extractingPath("$.paths['/api/v1/account/mfa'].delete.requestBody").isNotNull();
        docs.extractingPath("$.paths['/api/v1/cards'].post.responses['201'].content['application/json']").isNotNull();
        docs.extractingPath("$.paths['/api/v1/cards'].get.parameters[*].name").asArray().contains("page", "size", "sort");
    }

    /** Resposta: tudo obrigatório, menos o que pode vir null (teto do cartão, situação do teto). */
    @Test
    void shouldMarkResponseFieldsAsRequiredExceptNullableOnes() {
        var docs = assertThat(mvc.get().uri("/v3/api-docs")).bodyJson();

        docs.extractingPath("$.components.schemas.TokenResponse.required").asArray()
                .containsExactlyInAnyOrder("accessToken", "refreshToken", "tokenType", "expiresIn");
        docs.extractingPath("$.components.schemas.CardResponse.required").asArray()
                .contains("id", "name", "creditLimit").doesNotContain("monthlyBudget");
        docs.extractingPath("$.components.schemas.InvoiceResponse.required").asArray()
                .contains("total", "items").doesNotContain("budget");
        // Campo nullable que aponta para outro schema: oneOf [$ref, null], que o gerador TypeScript entende.
        docs.extractingPath("$.components.schemas.InvoiceResponse.properties.budget.oneOf[0].$ref")
                .isEqualTo("#/components/schemas/BudgetStatus");
        docs.extractingPath("$.components.schemas.InvoiceResponse.properties.budget.oneOf[1].type")
                .isEqualTo("null");
    }

    /** O navegador manda um OPTIONS antes da chamada real; a origem do Angular local é aceita. */
    @Test
    void shouldAllowPreflightFromConfiguredOrigin() {
        assertThat(preflight("http://localhost:4200"))
                .hasStatusOk()
                .headers().hasValue(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200");
    }

    /** O WebView do app Android (Capacitor) chama a API com a origem https://localhost. */
    @Test
    void shouldAllowPreflightFromAndroidApp() {
        assertThat(preflight("https://localhost"))
                .hasStatusOk()
                .headers().hasValue(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://localhost");
    }

    @Test
    void shouldRejectPreflightFromUnknownOrigin() {
        assertThat(preflight("https://site-malicioso.com")).hasStatus(403);
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult preflight(String origin) {
        return mvc.options().uri("/api/v1/cards")
                .header(HttpHeaders.ORIGIN, origin)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type")
                .exchange();
    }
}
