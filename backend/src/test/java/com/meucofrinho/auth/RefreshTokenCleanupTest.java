package com.meucofrinho.auth;

import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import com.meucofrinho.TestcontainersConfiguration;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class RefreshTokenCleanupTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    RefreshTokenCleanup cleanup;

    @Test
    void shouldDeleteOnlyExpiredTokens() throws Exception {
        registerAndGetAuthorization(mvc);
        UUID userId = jdbc.queryForObject("select id from users order by created_at desc limit 1", UUID.class);
        UUID expiredId = UUID.randomUUID();
        jdbc.update("""
                insert into refresh_tokens (id, user_id, session_id, token_hash, expires_at, created_at)
                values (?, ?, ?, ?, ?, ?)""",
                expiredId, userId, UUID.randomUUID(), "x".repeat(64), Timestamp.from(Instant.now().minus(1, ChronoUnit.DAYS)),
                Timestamp.from(Instant.now().minus(31, ChronoUnit.DAYS)));

        cleanup.deleteExpired();

        assertThat(count("select count(*) from refresh_tokens where id = ?", expiredId)).isZero();
        // O token emitido no cadastro ainda vale 30 dias e continua lá.
        assertThat(count("select count(*) from refresh_tokens where user_id = ?", userId)).isEqualTo(1);
    }

    private Integer count(String sql, UUID id) {
        return jdbc.queryForObject(sql, Integer.class, id);
    }
}
