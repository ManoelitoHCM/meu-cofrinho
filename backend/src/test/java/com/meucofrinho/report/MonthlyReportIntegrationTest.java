package com.meucofrinho.report;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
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
class MonthlyReportIntegrationTest {

    private static final YearMonth THIS_MONTH = YearMonth.now(TimeConfig.ZONE);
    /** O mês do fechamento: o que acabou. */
    private static final YearMonth LAST_MONTH = THIS_MONTH.minusMonths(1);
    private static final YearMonth MONTH_BEFORE = THIS_MONTH.minusMonths(2);

    /** Vence dia 10 e fecha 7 dias antes: dia 3. Compra até o dia 2 fica na fatura do próprio mês. */
    private static final String CARD = """
            {"name":"Nubank","brand":"MASTERCARD","creditLimit":5000.00,
             "monthlyBudget":400.00,"dueDay":10,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    private String authorization;
    private String cardId;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
        cardId = read(post("/api/v1/cards", CARD), "$.id");
    }

    @Test
    void shouldSummarizeTheMonthAgainstThePreviousOne() throws Exception {
        String market = read(post("/api/v1/categories", "{\"name\":\"Mercado\"}"), "$.id");
        // Fatura do mês anterior ao fechamento (fecha no dia 3 dele).
        post("/api/v1/purchases", purchase("Feira", "200.00", 1, MONTH_BEFORE.atDay(1), market));
        // Fatura do mês do fechamento: compras depois do dia 3 do mês anterior.
        post("/api/v1/purchases", purchase("Supermercado", "300.00", 1, MONTH_BEFORE.atDay(15), market));
        post("/api/v1/purchases", purchase("Cinema", "100.00", 1, MONTH_BEFORE.atDay(15), null));
        post("/api/v1/purchases", purchase("Geladeira", "600.00", 3, MONTH_BEFORE.atDay(15), null));
        post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":1000.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(MONTH_BEFORE));
        String goal = read(post("/api/v1/travel-goals", """
                {"name":"Chile","targetAmount":6000.00,"travelDate":"%s"}""".formatted(THIS_MONTH.plusMonths(6)
                .atDay(1))), "$.id");
        post("/api/v1/travel-goals/" + goal + "/deposits", deposit("150.00", LAST_MONTH.atDay(10)));
        // Guardado neste mês: fica para o próximo fechamento.
        post("/api/v1/travel-goals/" + goal + "/deposits", deposit("50.00", LocalDate.now(TimeConfig.ZONE)));

        MvcTestResult report = get("/api/v1/reports/monthly?month=" + LAST_MONTH);

        assertThat(report).hasStatusOk();
        assertThat(report).bodyJson().extractingPath("$.month").isEqualTo(LAST_MONTH.toString());
        // Cartão: 300 + 100 + 200 (1ª parcela); fora do cartão: o aluguel.
        assertThat(report).bodyJson().extractingPath("$.cardsTotal").isEqualTo(600.0);
        assertThat(report).bodyJson().extractingPath("$.otherFixedExpenses").isEqualTo(1000.0);
        assertThat(report).bodyJson().extractingPath("$.total").isEqualTo(1600.0);
        assertThat(report).bodyJson().extractingPath("$.previousTotal").isEqualTo(1200.0);
        assertThat(report).bodyJson().extractingPath("$.cards[0].budget").isEqualTo(400.0);
        assertThat(report).bodyJson().extractingPath("$.cards[0].overBudget").isEqualTo(true);
        // Sem categoria: cinema, parcela e aluguel; Mercado: 300 contra 200.
        assertThat(report).bodyJson().extractingPath("$.categories[0].categoryName").isEqualTo("Sem categoria");
        assertThat(report).bodyJson().extractingPath("$.categories[0].total").isEqualTo(1300.0);
        assertThat(report).bodyJson().extractingPath("$.categories[0].previousTotal").isEqualTo(1000.0);
        assertThat(report).bodyJson().extractingPath("$.categories[1].categoryName").isEqualTo("Mercado");
        assertThat(report).bodyJson().extractingPath("$.categories[1].total").isEqualTo(300.0);
        assertThat(report).bodyJson().extractingPath("$.categories[1].previousTotal").isEqualTo(200.0);
        assertThat(report).bodyJson().extractingPath("$.saved").isEqualTo(150.0);
        // Mês seguinte: a 2ª parcela e o aluguel.
        assertThat(report).bodyJson().extractingPath("$.nextMonth.month").isEqualTo(THIS_MONTH.toString());
        assertThat(report).bodyJson().extractingPath("$.nextMonth.total").isEqualTo(1200.0);
    }

    @Test
    void shouldDefaultToTheMonthThatEnded() {
        assertThat(get("/api/v1/reports/monthly"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.month").isEqualTo(LAST_MONTH.toString());
    }

    @Test
    void shouldAcceptTheCurrentMonthButNotTheNext() {
        assertThat(get("/api/v1/reports/monthly?month=" + THIS_MONTH)).hasStatusOk();
        assertThat(get("/api/v1/reports/monthly?month=" + THIS_MONTH.plusMonths(1)))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("O fechamento é de um mês que já começou. Para os próximos, veja a projeção.");
        assertThat(get("/api/v1/reports/monthly?month=novembro")).hasStatus(400);
    }

    @Test
    void shouldShowOnlyTheUsersOwnData() throws Exception {
        post("/api/v1/purchases", purchase("Supermercado", "300.00", 1, MONTH_BEFORE.atDay(15), null));
        String otherUser = registerAndGetAuthorization(mvc);

        MvcTestResult report = mvc.get().uri("/api/v1/reports/monthly?month=" + LAST_MONTH)
                .header(HttpHeaders.AUTHORIZATION, otherUser).exchange();

        assertThat(report).bodyJson().extractingPath("$.total").isEqualTo(0.0);
        assertThat(report).bodyJson().extractingPath("$.cards").asArray().isEmpty();
        assertThat(report).bodyJson().extractingPath("$.categories").asArray().isEmpty();
    }

    @Test
    void shouldRequireLogin() {
        assertThat(mvc.get().uri("/api/v1/reports/monthly").exchange()).hasStatus(401);
    }

    private String purchase(String description, String total, int installments, LocalDate date, String categoryId) {
        String category = categoryId == null ? "" : "\"categoryId\":\"%s\",".formatted(categoryId);
        return """
                {%s"cardId":"%s","description":"%s","totalAmount":%s,
                 "installmentCount":%d,"purchaseDate":"%s"}"""
                .formatted(category, cardId, description, total, installments, date);
    }

    private static String deposit(String amount, LocalDate date) {
        return """
                {"amount":%s,"depositDate":"%s"}""".formatted(amount, date);
    }

    private MvcTestResult get(String uri) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }
}
