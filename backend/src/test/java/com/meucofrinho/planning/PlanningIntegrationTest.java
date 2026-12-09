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
import org.springframework.jdbc.core.JdbcTemplate;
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

    private static final String GROSS_SALARY = """
            {"name":"Salário","amount":6000.00,"type":"GROSS_SALARY","frequency":"MONTHLY","startMonth":"%s"}"""
            .formatted(THIS_MONTH);

    /** Férias em julho sobre R$ 6.000,00; os dias entram com formatted(dias, vendidos). */
    private static final String VACATION = """
            {"name":"Férias","amount":6000.00,"type":"VACATION","frequency":"YEARLY","paymentMonth":7,
             "startMonth":"%s","vacationDays":%%d,"soldVacationDays":%%d}""".formatted(THIS_MONTH);

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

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
    void shouldTreatIncomeWithoutTypeAsNet() {
        // Corpo de um app de antes da D-170: sem type.
        MvcTestResult created = post("/api/v1/incomes", SALARY);

        assertThat(created).bodyJson().extractingPath("$.type").isEqualTo("NET");
        assertThat(created).bodyJson().extractingPath("$.netAmount").isEqualTo(5000.0);
        assertThat(created).bodyJson().extractingPath("$.vacationDays").isNull();
    }

    @Test
    void shouldDeductInssAndIncomeTaxFromGrossSalary() {
        MvcTestResult created = post("/api/v1/incomes", GROSS_SALARY);

        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.amount").isEqualTo(6000.0);
        assertThat(created).bodyJson().extractingPath("$.type").isEqualTo("GROSS_SALARY");
        assertThat(created).bodyJson().extractingPath("$.netAmount").isEqualTo(4973.39);

        // A sobra do mês usa o líquido.
        assertThat(get("/api/v1/planning?months=1"))
                .bodyJson().extractingPath("$.months[0].income").isEqualTo(4973.39);
    }

    @Test
    void shouldComputeThirteenthSalaryInstallment() {
        MvcTestResult created = post("/api/v1/incomes", """
                {"name":"13º, 2ª parcela","amount":6000.00,"type":"THIRTEENTH_SECOND","frequency":"YEARLY",
                 "paymentMonth":12,"startMonth":"%s"}""".formatted(THIS_MONTH));

        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.netAmount").isEqualTo(1973.39);
    }

    @Test
    void shouldComputeVacationExtra() {
        MvcTestResult created = post("/api/v1/incomes", VACATION.formatted(20, 10));

        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.vacationDays").isEqualTo(20);
        assertThat(created).bodyJson().extractingPath("$.soldVacationDays").isEqualTo(10);
        assertThat(created).bodyJson().extractingPath("$.netAmount").isEqualTo(4075.98);
    }

    @Test
    void shouldRejectTypeThatDoesNotMatchFrequency() {
        assertThat(post("/api/v1/incomes", GROSS_SALARY.replace("\"MONTHLY\"", "\"YEARLY\",\"paymentMonth\":12")))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("Salário bruto é renda mensal. Para o 13º e as férias, escolha o tipo de cada um.");
        assertThat(post("/api/v1/incomes", GROSS_SALARY.replace("GROSS_SALARY", "THIRTEENTH_SINGLE")))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("13º e férias são renda anual: informe o mês em que entram.");
    }

    @Test
    void shouldRejectInvalidVacationDays() {
        assertThat(post("/api/v1/incomes", VACATION.formatted(25, 10)))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Os dias de férias e os vendidos somam no máximo 30.");
        assertThat(post("/api/v1/incomes", VACATION.formatted(3, 0))).hasStatus(400);
    }

    @Test
    void shouldEstimateIncomeFromSalary() {
        MvcTestResult salary = get("/api/v1/incomes/estimate?type=GROSS_SALARY&salary=6500.00");

        assertThat(salary).hasStatusOk();
        assertThat(salary).bodyJson().extractingPath("$.inss").isEqualTo(711.51);
        assertThat(salary).bodyJson().extractingPath("$.incomeTax").isEqualTo(569.92);
        assertThat(salary).bodyJson().extractingPath("$.netAmount").isEqualTo(5218.57);

        MvcTestResult vacation = get(
                "/api/v1/incomes/estimate?type=VACATION&salary=6000.00&vacationDays=20&soldVacationDays=10");
        assertThat(vacation).bodyJson().extractingPath("$.vacationBonus").isEqualTo(1333.33);
        assertThat(vacation).bodyJson().extractingPath("$.vacationAllowance").isEqualTo(2666.67);
        assertThat(vacation).bodyJson().extractingPath("$.incomeTax").isEqualTo(-262.65);

        assertThat(get("/api/v1/incomes/estimate?type=GROSS_SALARY&salary=0")).hasStatus(400);
        assertThat(get("/api/v1/incomes/estimate?type=NET&salary=100.00")).hasStatus(422);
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
    void shouldSplitSavingsGoalBetweenTravelAndSavings() {
        post("/api/v1/incomes", SALARY);
        put("/api/v1/planning/savings-goal", """
                {"mode":"AMOUNT","value":1000}""");
        // Viagem daqui a 4 meses: guarda-se neste mês e nos 3 seguintes, 2400 / 4 = 600 por mês.
        post("/api/v1/travel-goals", """
                {"name":"Chile","targetAmount":2400.00,"travelDate":"%s"}"""
                .formatted(THIS_MONTH.plusMonths(4).atDay(15)));

        MvcTestResult summary = get("/api/v1/planning?months=5");

        assertThat(summary).bodyJson().extractingPath("$.travelGoals[0].name").isEqualTo("Chile");
        assertThat(summary).bodyJson().extractingPath("$.travelGoals[0].monthlyAmount").isEqualTo(600.0);
        assertThat(summary).bodyJson().extractingPath("$.travelGoals[0].lastMonth")
                .isEqualTo(THIS_MONTH.plusMonths(3).toString());
        assertThat(summary).bodyJson().extractingPath("$.months[0].travelSavings").isEqualTo(600.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].generalSavings").isEqualTo(400.0);
        assertThat(summary).bodyJson().extractingPath("$.months[0].freeToSpend").isEqualTo(4000.0);
        // No mês da viagem, a meta inteira volta para a poupança.
        assertThat(summary).bodyJson().extractingPath("$.months[4].travelSavings").isEqualTo(0.0);
        assertThat(summary).bodyJson().extractingPath("$.months[4].generalSavings").isEqualTo(1000.0);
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
    void shouldEstimateTheBalanceFromTheOpeningOne() {
        post("/api/v1/incomes", SALARY);

        assertThat(get("/api/v1/planning")).bodyJson().extractingPath("$.openingBalance").isNull();
        assertThat(get("/api/v1/planning")).bodyJson().extractingPath("$.months[0].estimatedBalance").isNull();

        MvcTestResult saved = put("/api/v1/planning/opening-balance", "{\"amount\":-200.50}");
        assertThat(saved).hasStatusOk();
        assertThat(saved).bodyJson().extractingPath("$.amount").isEqualTo(-200.5);
        assertThat(saved).bodyJson().extractingPath("$.month").isEqualTo(THIS_MONTH.toString());

        MvcTestResult summary = get("/api/v1/planning?months=2");
        assertThat(summary).bodyJson().extractingPath("$.openingBalance.amount").isEqualTo(-200.5);
        assertThat(summary).bodyJson().extractingPath("$.months[0].estimatedBalance").isEqualTo(4799.5);
        assertThat(summary).bodyJson().extractingPath("$.months[1].estimatedBalance").isEqualTo(9799.5);
    }

    /** Informado há dois meses: o saldo de hoje soma o que sobrou nesses meses, e a lista começa no atual. */
    @Test
    void shouldCarryAnOlderOpeningBalanceToTheCurrentMonth() {
        post("/api/v1/incomes", SALARY.replace(THIS_MONTH.toString(), THIS_MONTH.minusMonths(1).toString()));
        post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":1500.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(THIS_MONTH.minusMonths(2)));
        put("/api/v1/planning/opening-balance", "{\"amount\":10000.00}");
        // Só esta conta tem 10000,00 de saldo.
        assertThat(jdbc.update("update opening_balances set balance_month = ? where amount = 10000.00",
                THIS_MONTH.minusMonths(2).atDay(1))).isEqualTo(1);

        MvcTestResult summary = get("/api/v1/planning?months=2");

        assertThat(summary).bodyJson().extractingPath("$.openingBalance.month")
                .isEqualTo(THIS_MONTH.minusMonths(2).toString());
        assertThat(summary).bodyJson().extractingPath("$.months.length()").isEqualTo(2);
        assertThat(summary).bodyJson().extractingPath("$.months[0].month").isEqualTo(THIS_MONTH.toString());
        // 10000 − 1500 (sem renda) + 3500 + 3500 no mês atual.
        assertThat(summary).bodyJson().extractingPath("$.months[0].estimatedBalance").isEqualTo(15500.0);

        // Informar de novo recomeça do mês atual.
        put("/api/v1/planning/opening-balance", "{\"amount\":0}");
        assertThat(get("/api/v1/planning?months=2"))
                .bodyJson().extractingPath("$.months[0].estimatedBalance").isEqualTo(3500.0);
    }

    @Test
    void shouldDeleteAndKeepOpeningBalancePerUser() throws Exception {
        put("/api/v1/planning/opening-balance", "{\"amount\":800.00}");

        assertThat(mvc.get().uri("/api/v1/planning")
                .header(HttpHeaders.AUTHORIZATION, registerAndGetAuthorization(mvc)).exchange())
                .bodyJson().extractingPath("$.openingBalance").isNull();

        for (int i = 0; i < 2; i++) { // Apagar de novo não é erro.
            assertThat(mvc.delete().uri("/api/v1/planning/opening-balance")
                    .header(HttpHeaders.AUTHORIZATION, authorization)).hasStatus(204);
        }
        assertThat(get("/api/v1/planning")).bodyJson().extractingPath("$.openingBalance").isNull();
    }

    @Test
    void shouldRejectInvalidOpeningBalance() {
        assertThat(put("/api/v1/planning/opening-balance", "{}")).hasStatus(400);
        assertThat(put("/api/v1/planning/opening-balance", "{\"amount\":10.005}")).hasStatus(400);
        assertThat(put("/api/v1/planning/opening-balance", "{\"amount\":12345678901.00}")).hasStatus(400);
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
