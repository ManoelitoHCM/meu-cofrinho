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
                .bodyJson().extractingPath("$.info.title").isEqualTo("Meu Cofrinho API");
    }

    @Test
    void shouldDocumentEndpointsAndBearerAuth() {
        var docs = assertThat(mvc.get().uri("/v3/api-docs")).bodyJson();

        docs.extractingPath("$.paths['/api/v1/purchases']").isNotNull();
        docs.extractingPath("$.paths['/api/v1/invoices/projection']").isNotNull();
        docs.extractingPath("$.components.securitySchemes.bearerAuth.scheme").isEqualTo("bearer");
    }

    /** O navegador manda um OPTIONS antes da chamada real; a origem do Angular local é aceita. */
    @Test
    void shouldAllowPreflightFromConfiguredOrigin() {
        assertThat(preflight("http://localhost:4200"))
                .hasStatusOk()
                .headers().hasValue(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200");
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
