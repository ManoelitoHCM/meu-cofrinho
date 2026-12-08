package com.meucofrinho.shared;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Liga os métodos @Async: rodam em segundo plano, no pool de threads que o Spring Boot já cria
 * (applicationTaskExecutor). Hoje só o envio de e-mail usa (D-208).
 */
@Configuration
@EnableAsync
class AsyncConfig {
}
