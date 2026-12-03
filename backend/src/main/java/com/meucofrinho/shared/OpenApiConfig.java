package com.meucofrinho.shared;

import java.util.List;
import java.util.Map;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Schema;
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

    /**
     * Nome de operação único no formato recursoMetodo (cardCreate, authLogin, invoiceProjection).
     * Sem isso o springdoc usa só o nome do método, e create/list/get de controllers diferentes
     * viram create_1, create_2... no cliente gerado. A tag agrupa as rotas por recurso.
     */
    @Bean
    OperationCustomizer operationIdByResource() {
        return (operation, handlerMethod) -> {
            String resource = handlerMethod.getBeanType().getSimpleName().replace("Controller", "");
            operation.setOperationId(StringUtils.uncapitalize(resource)
                    + StringUtils.capitalize(handlerMethod.getMethod().getName()));
            operation.setTags(List.of(resource));
            return operation;
        };
    }

    /**
     * Records de resposta sempre trazem todas as chaves no JSON (o Jackson escreve até os nulls),
     * então todo campo é obrigatório no contrato, menos os marcados com @Schema(nullable = true).
     * Sem isso o cliente TypeScript tipa tudo como opcional (accessToken?: string).
     * Os *Request ficam de fora: neles quem diz o que é obrigatório é o Bean Validation.
     */
    @Bean
    OpenApiCustomizer requiredResponseFields() {
        return openApi -> openApi.getComponents().getSchemas().forEach((name, schema) -> {
            if (name.endsWith("Request") || schema.getProperties() == null) {
                return;
            }
            Map<String, Schema> properties = schema.getProperties();
            schema.setRequired(properties.entrySet().stream()
                    .filter(entry -> !isNullable(entry.getValue()))
                    .map(Map.Entry::getKey)
                    .toList());
        });
    }

    private static boolean isNullable(Schema<?> property) {
        if (Boolean.TRUE.equals(property.getNullable())) {
            return true;
        }
        if (property.getTypes() != null && property.getTypes().contains("null")) {
            return true;
        }
        // campo nullable que aponta para outro schema ($ref) vira oneOf: [$ref, null] no OpenAPI 3.1
        List<Schema> options = property.getOneOf() != null ? property.getOneOf() : property.getAnyOf();
        return options != null && options.stream().anyMatch(OpenApiConfig::isNullable);
    }
}
