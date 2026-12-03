package com.meucofrinho.shared;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;

/**
 * Cabeçalho da documentação OpenAPI (/v3/api-docs) e o esquema de autenticação.
 * Com o esquema "bearerAuth", o Swagger UI ganha o botão Authorize para colar o access token.
 * Os endpoints e os modelos são descobertos sozinhos a partir dos controllers e records.
 */
@Configuration
class OpenApiConfig {

    static final String BEARER_AUTH = "bearerAuth";

    @Bean
    OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Meu Cofrinho API")
                        .version("v1")
                        .description("Controle de gastos no cartão de crédito: compras parceladas, "
                                + "teto mensal, contas fixas e projeção de faturas."))
                .components(new Components().addSecuritySchemes(BEARER_AUTH, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER_AUTH));
    }
}
