package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;
import com.meucofrinho.TestcontainersConfiguration;

/** Exclusão da conta: pede a senha, apaga tudo o que é da pessoa e encerra as sessões. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AccountIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String email;
    private String authorization;
    private String refreshToken;

    @BeforeEach
    void registerUser() throws Exception {
        email = "conta-" + UUID.randomUUID() + "@teste.com";
        MvcTestResult registration = post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\",\"categories\":[\"RENT\"]}"
                        .formatted(email, PASSWORD), null);
        authorization = "Bearer " + read(registration, "$.accessToken");
        refreshToken = read(registration, "$.refreshToken");
    }

    @Test
    void shouldNotDeleteWithWrongPassword() throws Exception {
        assertThat(delete("senha-errada-123"))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Senha incorreta.");

        assertThat(login()).hasStatusOk();
    }

    /** Apaga em cascata até o que tem ligação entre si (compra no cartão, conta fixa no cartão). */
    @Test
    void shouldDeleteAccountAndAllItsData() throws Exception {
        String cardId = read(post("/api/v1/cards",
                "{\"name\":\"Nubank\",\"brand\":\"MASTERCARD\",\"creditLimit\":5000.00,\"dueDay\":10,\"closingDaysBeforeDue\":7}",
                authorization), "$.id");
        assertThat(post("/api/v1/purchases", """
                {"cardId":"%s","description":"Notebook","totalAmount":3000.00,
                 "installmentCount":3,"purchaseDate":"2026-12-10"}""".formatted(cardId), authorization)).hasStatus(201);
        assertThat(post("/api/v1/fixed-expenses", """
                {"name":"Streaming","amount":40.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"2027-01",
                 "cardId":"%s"}""".formatted(cardId), authorization)).hasStatus(201);
        assertThat(post("/api/v1/incomes",
                "{\"name\":\"Salário\",\"amount\":5000.00,\"frequency\":\"MONTHLY\",\"startMonth\":\"2027-01\"}",
                authorization)).hasStatus(201);
        assertThat(mvc.put().uri("/api/v1/planning/savings-goal")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"mode\":\"PERCENT\",\"value\":10}")).hasStatusOk();
        String goalId = read(post("/api/v1/travel-goals",
                "{\"name\":\"Chile\",\"targetAmount\":8000.00,\"travelDate\":\"2099-07-15\"}", authorization), "$.id");
        assertThat(post("/api/v1/travel-goals/" + goalId + "/deposits",
                "{\"amount\":500.00,\"depositDate\":\"2026-01-05\"}", authorization)).hasStatus(201);
        UUID userId = jdbc.queryForObject("select id from users where email = ?", UUID.class, email);

        assertThat(delete(PASSWORD)).hasStatus(204);

        assertThat(jdbc.queryForObject("select count(*) from users where id = ?", Long.class, userId)).isZero();
        // Toda tabela com dono (coluna user_id), inclusive as que vierem depois: nenhuma pode guardar sobra da conta.
        List<String> tables = jdbc.queryForList("""
                select table_name from information_schema.columns
                where table_schema = current_schema() and column_name = 'user_id'""", String.class);
        assertThat(tables).contains("cards", "purchases", "incomes", "savings_goals", "travel_goals");
        for (String table : tables) {
            assertThat(jdbc.queryForObject("select count(*) from " + table + " where user_id = ?", Long.class, userId))
                    .as(table).isZero();
        }
        // Os aportes não têm user_id: vão junto com a meta.
        assertThat(jdbc.queryForObject("select count(*) from travel_deposits where goal_id = ?", Long.class,
                UUID.fromString(goalId))).isZero();
        assertThat(login()).hasStatus(401);
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(refreshToken), null))
                .hasStatus(401);
    }

    /** O access token vale até 15 minutos depois da exclusão; gravar com ele dá 401, não erro 500 (D-175). */
    @Test
    void shouldAnswerUnauthorizedToTokenOfDeletedAccount() {
        assertThat(delete(PASSWORD)).hasStatus(204);

        assertThat(post("/api/v1/cards",
                "{\"name\":\"Nubank\",\"brand\":\"MASTERCARD\",\"creditLimit\":5000.00,\"dueDay\":10,\"closingDaysBeforeDue\":7}",
                authorization))
                .hasStatus(401)
                .bodyJson().extractingPath("$.detail").isEqualTo("Sessão inválida. Faça login novamente.");
    }

    @Test
    void shouldLimitPasswordAttempts() {
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            assertThat(delete("senha-errada-123")).hasStatus(403);
        }
        assertThat(delete(PASSWORD)).hasStatus(429);
    }

    @Test
    void shouldRequireToken() {
        assertThat(mvc.delete().uri("/api/v1/account")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"%s\"}".formatted(PASSWORD)))
                .hasStatus(401);
    }

    private MvcTestResult delete(String password) {
        return mvc.delete().uri("/api/v1/account")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"%s\"}".formatted(password))
                .exchange();
    }

    private MvcTestResult login() {
        return post("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD), null);
    }

    private MvcTestResult post(String uri, String json, String authorizationHeader) {
        var request = mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json);
        if (authorizationHeader != null) {
            request.header(HttpHeaders.AUTHORIZATION, authorizationHeader);
        }
        return request.exchange();
    }

    private static String read(MvcTestResult result, String jsonPath) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), jsonPath);
    }
}
