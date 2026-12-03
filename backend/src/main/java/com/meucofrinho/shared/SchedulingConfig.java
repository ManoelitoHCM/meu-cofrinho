package com.meucofrinho.shared;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Liga os métodos @Scheduled (tarefas periódicas como a limpeza de tokens). */
@Configuration
@EnableScheduling
class SchedulingConfig {
}
