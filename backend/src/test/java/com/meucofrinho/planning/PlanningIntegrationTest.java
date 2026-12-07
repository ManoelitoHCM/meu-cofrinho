package com.meucofrinho.planning;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;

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
import com.meucofrinho.shared.TimeConfig;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PlanningIntegrationTest {

    /** O planejamento começa no mês atual: os dados de teste também. */
    private static final YearMonth THIS_MONTH = YearMonth.now(TimeConfig.ZONE);

    private static final String SALARY = """
            {"name":"Salário","amount":5000.00,"frequency":"MONTHLY","startMonth":"%s"}""".formatted(THIS_MONTH);

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldCreateUpdateListAndDeleteIncome() throws Exception {
        MvcTestResult created = post("/api/v1/incomes", SALARY);
        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.paymentMonth").isNull();
        String id = read(created, "$.id");

        assertThat(put("/api/v1/incomes/" + id, SALARY.replace("5000.00", "5400.00")))
                .hasStatusOk()
                .bodyJson().extractingPath("$.amount").isEqualTo(5400.0);
        assertThat(get("/api/v1/incomes")).bodyJson().extractingPath("$.content.length()").isEqualTo(1);

        assertThat(mvc.delete().uri("/api/v1/incomes/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(204);
        assertThat(get("/api/v1/incomes/" + id)).hasStatus(404);
    }

    @Test
    void shouldRejectYearlyIncomeWithoutMonth() {
        assertThat(post("/api/v1/incomes", SALARY.replace("MONTHLY", "YEARLY")))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Renda anual precisa do mês em que entra.");
    }

    @Test
    void shouldNotAccessAnotherUsersIncome() throws Exception {
        String id = read(post("/api/v1/incomes", SALARY), "$.id");

        assertThat(mvc.get().uri("/api/v1/incomes/" + id)
                .header(HttpHeaders.AUTHORIZATION, registerAndGetAuthorization(mvc)))
                .hasStatus(404);
    }

    @Test
    void shouldComputeLeftoverFromIncomeExpensesAndGoal() {
        post("/api/v1/incomes", SALARY);
        post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":1500.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(THIS_MONTH));
        put("/api/v1/planning/savings-goal", """
                {"mode":"PERCENT","value":10}""");

        MvcTestResult summary = get("/api/v1/planning?months=3");

        assertThat(summary).hasStatusOk();
        assertThat(summary).bodyJson().extractingPath("$.savingsGoal.mode").isEqualTo("PERCENT");
        assertThat(summary).bodyJson().extractingPath("$.months.length()").isEqualTo(3);
        assertThat(summary).bodyJson().extractingPath("$.months[0].month").isEqualTo(THIS_MONTH.toString());
        assertThat(summary).bodyJson().extractingPath("$.months[0].income").isEqualTo(5000.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].committed").isEqualTo(1500.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].savingsTarget").isEqualTo(500.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].leftover").isEqualTo(3500.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].freeToSpend").isEqualTo(3000.0);
    }

    @Test
    void shouldReplaceAndDeleteSavingsGoal() {
        assertThat(put("/api/v1/planning/savings-goal", """
                {"mode":"PERCENT","value":10}""")).hasStatusOk();
        assertThat(put("/api/v1/planning/savings-goal", """
                {"mode":"AMOUNT","value":800}"""))
                .hasStatusOk()
                .bodyJson().extractingPath("$.mode").isEqualTo("AMOUNT");

        assertThat(mvc.delete().uri("/api/v1/planning/savings-goal").header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(204);
        assertThat(get("/api/v1/planning")).bodyJson().extractingPath("$.savingsGoal").isNull();
        // Apagar de novo não é erro.
        assertThat(mvc.delete().uri("/api/v1/planning/savings-goal").header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(204);
    }

    @Test
    void shouldKeepGoalPerUser() throws Exception {
        put("/api/v1/planning/savings-goal", """
                {"mode":"AMOUNT","value":800}""");

        assertThat(mvc.get().uri("/api/v1/planning")
                .header(HttpHeaders.AUTHORIZATION, registerAndGetAuthorization(mvc)).exchange())
                .bodyJson().extractingPath("$.savingsGoal").isNull();
    }

    @Test
    void shouldRejectPercentAboveOneHundred() {
        assertThat(put("/api/v1/planning/savings-goal", """
                {"mode":"PERCENT","value":150}"""))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("A porcentagem vai até 100%.");
    }

    @Test
    void shouldRejectMonthsOutOfRange() {
        assertThat(get("/api/v1/planning?months=25")).hasStatus(400);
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
