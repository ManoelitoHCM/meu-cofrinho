package com.meucofrinho.auth;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Liga o limite por IP só nas rotas abertas que recebem senha. */
@Configuration
class AuthWebConfig implements WebMvcConfigurer {

    private final AuthRateLimitInterceptor rateLimitInterceptor;

    AuthWebConfig(AuthRateLimitInterceptor rateLimitInterceptor) {
        this.rateLimitInterceptor = rateLimitInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(rateLimitInterceptor)
                .addPathPatterns("/api/v1/auth/login", "/api/v1/auth/register");
    }
}
