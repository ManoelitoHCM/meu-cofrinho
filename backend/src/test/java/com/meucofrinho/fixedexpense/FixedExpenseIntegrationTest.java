package com.meucofrinho.fixedexpense;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.meucofrinho.TestcontainersConfiguration;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FixedExpenseIntegrationTest {

    private static final String RENT = """
            {"name":"Aluguel","amount":1500.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"2027-01"}""";

    private static final String CARD = """
            {"name":"Nubank","brand":"MASTERCARD","creditLimit":5000.00,"dueDay":10,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldCreateGetUpdateAndDelete() throws Exception {
        MvcTestResult created = post("/api/v1/fixed-expenses", RENT);
        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.startMonth").isEqualTo("2027-01");
        assertThat(created).bodyJson().extractingPath("$.cardId").isNull();
        String id = read(created, "$.id");

        assertThat(put("/api/v1/fixed-expenses/" + id, RENT.replace("1500.00", "1650.00")))
                .hasStatusOk()
                .bodyJson().extractingPath("$.amount").isEqualTo(1650.0);

        assertThat(mvc.delete().uri("/api/v1/fixed-expenses/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(204);
        assertThat(get("/api/v1/fixed-expenses/" + id)).hasStatus(404);
    }

    @Test
    void shouldCreateYearlyExpense() {
        String iptu = """
                {"name":"IPTU","amount":900.00,"dueDay":10,"frequency":"YEARLY","dueMonth":2,"startMonth":"2027-01"}""";

        assertThat(post("/api/v1/fixed-expenses", iptu))
                .hasStatus(201)
                .bodyJson().extractingPath("$.dueMonth").isEqualTo(2);
    }

    @Test
    void shouldRejectYearlyWithoutDueMonth() {
        assertThat(post("/api/v1/fixed-expenses", RENT.replace("MONTHLY", "YEARLY")))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Conta anual precisa do mês de vencimento.");
    }

    @Test
    void shouldRejectInvalidMonthFormat() {
        assertThat(post("/api/v1/fixed-expenses", RENT.replace("2027-01", "janeiro"))).hasStatus(400);
    }

    @Test
    void shouldRejectCardFromAnotherUser() throws Exception {
        String othersCard = read(mvc.post().uri("/api/v1/cards")
                .header(HttpHeaders.AUTHORIZATION, registerAndGetAuthorization(mvc))
                .contentType(MediaType.APPLICATION_JSON).content(CARD).exchange(), "$.id");

        assertThat(post("/api/v1/fixed-expenses", withCard(othersCard))).hasStatus(422);
    }

    @Test
    void shouldBlockDeletingCardWithFixedExpense() throws Exception {
        String cardId = read(post("/api/v1/cards", CARD), "$.id");
        post("/api/v1/fixed-expenses", withCard(cardId));

        assertThat(mvc.delete().uri("/api/v1/cards/" + cardId).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(409);
    }

    @Test
    void shouldNotAccessAnotherUsersExpense() throws Exception {
        String id = read(post("/api/v1/fixed-expenses", RENT), "$.id");

        assertThat(mvc.get().uri("/api/v1/fixed-expenses/" + id)
                .header(HttpHeaders.AUTHORIZATION, registerAndGetAuthorization(mvc)))
                .hasStatus(404);
    }

    private static String withCard(String cardId) {
        return RENT.replace("\"startMonth\"", "\"cardId\":\"" + cardId + "\",\"startMonth\"");
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult put(String uri, String json) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult get(String uri) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }
}
