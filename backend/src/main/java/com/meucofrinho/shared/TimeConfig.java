package com.meucofrinho.shared;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * O "agora" do sistema vem de um Clock injetado, nunca de LocalDate.now() direto.
 * Assim os testes podem fixar a data (ex.: "hoje é 10/03") e a regra de fechamento
 * de fatura fica testável. O fuso é fixo porque a fatura vira no horário de Brasília,
 * não no horário do servidor.
 */
@Configuration
public class TimeConfig {

    public static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");

    @Bean
    Clock clock() {
        return Clock.system(ZONE);
    }
}
