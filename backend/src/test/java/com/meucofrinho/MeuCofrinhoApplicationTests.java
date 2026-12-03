package com.meucofrinho;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Teste de fumaça: sobe a aplicação inteira contra um Postgres real em container.
 * Se o contexto do Spring, a conexão ou as migrações quebrarem, este teste falha.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class MeuCofrinhoApplicationTests {

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void shouldStartContextAndApplyAllMigrations() {
        Integer failed = jdbc.queryForObject(
                "select count(*) from flyway_schema_history where not success", Integer.class);

        assertThat(failed).isZero();
    }
}
