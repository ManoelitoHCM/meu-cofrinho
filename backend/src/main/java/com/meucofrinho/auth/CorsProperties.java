package com.meucofrinho.auth;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotEmpty;

/** Origens (front web e app) que podem chamar a API pelo navegador. Lida de app.security.cors. */
@Validated
@ConfigurationProperties(prefix = "app.security.cors")
public record CorsProperties(@NotEmpty List<String> allowedOrigins) {
}
