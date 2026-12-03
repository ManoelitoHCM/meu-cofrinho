package com.meucofrinho;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Teste de fumaça: sobe a aplicação inteira contra um Postgres real em container.
 * Se o contexto do Spring, a conexão ou as migrações quebrarem, este teste falha.
 */
@Testcontainers
@SpringBootTest
class MeuCofrinhoApplicationTests {

    // @ServiceConnection faz o Spring usar este container no lugar do datasource do application-dev.yml.
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void shouldStartContextAndApplyMigrations() {
        Integer applied = jdbc.queryForObject(
                "select count(*) from flyway_schema_history where success", Integer.class);

        assertThat(applied).isEqualTo(1);
    }
}
