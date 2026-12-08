package com.meucofrinho.auth;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Liga os limites de chamadas: por IP nas rotas abertas que recebem senha, e por usuário em todas
 * as rotas com login (as /auth ficam de fora: não têm usuário logado).
 */
@Configuration
class AuthWebConfig implements WebMvcConfigurer {

    private final AuthRateLimitInterceptor rateLimitInterceptor;
    private final UserRateLimitInterceptor userRateLimitInterceptor;

    AuthWebConfig(AuthRateLimitInterceptor rateLimitInterceptor, UserRateLimitInterceptor userRateLimitInterceptor) {
        this.rateLimitInterceptor = rateLimitInterceptor;
        this.userRateLimitInterceptor = userRateLimitInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(rateLimitInterceptor)
                .addPathPatterns(
                        "/api/v1/auth/login",
                        "/api/v1/auth/register",
                        "/api/v1/auth/refresh",
                        "/api/v1/auth/logout",
                        "/api/v1/auth/password-reset/**");
        registry.addInterceptor(userRateLimitInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/v1/auth/**");
    }
}
