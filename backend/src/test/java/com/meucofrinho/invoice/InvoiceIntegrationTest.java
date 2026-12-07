package com.meucofrinho.invoice;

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
import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.shared.TimeConfig;

/**
 * As compras usam a data de hoje, e os meses esperados são calculados a partir dela.
 * Assim o teste passa em qualquer dia do ano, sem depender de um relógio fixo.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class InvoiceIntegrationTest {

    /** Fecha dia 10, vence dia 17, teto de R$ 500 e limite de R$ 2.000. */
    private static final String CARD = """
            {"name":"Nubank","brand":"MASTERCARD","creditLimit":2000.00,
             "monthlyBudget":500.00,"dueDay":17,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    private String authorization;
    private String cardId;
    private YearMonth openMonth;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
        cardId = read(post("/api/v1/cards", CARD), "$.id");

        LocalDate today = LocalDate.now(TimeConfig.ZONE);
        openMonth = new BillingCycle(17, 7).statementMonthFor(today);

        // R$ 300 em 3x (100 por mês) + R$ 450 à vista: a fatura aberta soma R$ 550 e estoura o teto.
        post("/api/v1/purchases", purchase("Notebook", "300.00", 3, today));
        post("/api/v1/purchases", purchase("Mercado", "450.00", 1, today));
    }

    @Test
    void shouldReturnCurrentInvoiceWithBudgetAndLimit() {
        MvcTestResult invoice = get("/api/v1/cards/" + cardId + "/invoices/current");

        assertThat(invoice).hasStatusOk();
        assertThat(invoice).bodyJson().extractingPath("$.statementMonth").isEqualTo(openMonth.toString());
        assertThat(invoice).bodyJson().extractingPath("$.status").isEqualTo("OPEN");
        assertThat(invoice).bodyJson().extractingPath("$.total").isEqualTo(550.0);
        assertThat(invoice).bodyJson().extractingPath("$.items").asArray().hasSize(2);
        assertThat(invoice).bodyJson().extractingPath("$.budget.overBudget").isEqualTo(true);
        assertThat(invoice).bodyJson().extractingPath("$.budget.usagePercent").isEqualTo(110.0);
        // Limite comprometido: R$ 550 desta fatura + R$ 200 das parcelas futuras.
        assertThat(invoice).bodyJson().extractingPath("$.limit.used").isEqualTo(750.0);
        assertThat(invoice).bodyJson().extractingPath("$.limit.available").isEqualTo(1250.0);
    }

    @Test
    void shouldReturnFutureInvoiceWithRemainingInstallment() {
        MvcTestResult invoice = get("/api/v1/cards/" + cardId + "/invoices/" + openMonth.plusMonths(1));

        assertThat(invoice).bodyJson().extractingPath("$.status").isEqualTo("FUTURE");
        assertThat(invoice).bodyJson().extractingPath("$.total").isEqualTo(100.0);
        assertThat(invoice).bodyJson().extractingPath("$.items[0].installmentNumber").isEqualTo(2);
        assertThat(invoice).bodyJson().extractingPath("$.budget.overBudget").isEqualTo(false);
    }

    @Test
    void shouldReturnDueDateInSameMonthWhenDueDayIsAfterClosingDay() {
        assertThat(get("/api/v1/cards/" + cardId + "/invoices/" + openMonth))
                .bodyJson().extractingPath("$.dueDate").isEqualTo(openMonth.atDay(17).toString());
    }

    @Test
    void shouldProjectMonthsWithTotals() {
        MvcTestResult projection = get("/api/v1/invoices/projection?months=4");

        assertThat(projection).hasStatusOk();
        assertThat(projection).bodyJson().extractingPath("$.months").asArray().hasSize(4);
        assertThat(projection).bodyJson()
                .extractingPath("$.months[?(@.statementMonth == '" + openMonth + "')].total")
                .asArray().containsExactly(550.0);
        assertThat(projection).bodyJson()
                .extractingPath("$.months[?(@.statementMonth == '" + openMonth.plusMonths(2) + "')].total")
                .asArray().containsExactly(100.0);
    }

    /**
     * Conta de R$ 80 no cartão, cobrada no dia 5: antes do fechamento (dia 10), então cai na
     * fatura do próprio mês. Começa no mês da fatura aberta para não aparecer antes.
     */
    @Test
    void shouldIncludeFixedExpenseChargedOnCard() {
        post("/api/v1/fixed-expenses", """
                {"name":"Streaming","amount":80.00,"dueDay":5,"frequency":"MONTHLY",
                 "startMonth":"%s","cardId":"%s"}""".formatted(openMonth, cardId));

        MvcTestResult invoice = get("/api/v1/cards/" + cardId + "/invoices/" + openMonth);

        assertThat(invoice).bodyJson().extractingPath("$.total").isEqualTo(630.0);
        assertThat(invoice).bodyJson().extractingPath("$.items").asArray().hasSize(3);
        assertThat(invoice).bodyJson()
                .extractingPath("$.items[?(@.type == 'FIXED_EXPENSE')].description")
                .asArray().containsExactly("Streaming");
        // Só ocupa o limite depois de cobrada (D-181). O dia 5 da fatura aberta pode já ter passado ou não.
        boolean charged = !openMonth.atDay(5).isAfter(LocalDate.now(TimeConfig.ZONE));
        assertThat(invoice).bodyJson().extractingPath("$.limit.used").isEqualTo(charged ? 830.0 : 750.0);
    }

    /** Conta cobrada hoje na fatura aberta já passou no cartão: ocupa o limite (D-181). */
    @Test
    void shouldCountFixedExpenseAlreadyChargedInUsedLimit() {
        LocalDate today = LocalDate.now(TimeConfig.ZONE);
        post("/api/v1/fixed-expenses", """
                {"name":"Academia","amount":120.00,"dueDay":%d,"frequency":"MONTHLY",
                 "startMonth":"%s","cardId":"%s"}""".formatted(today.getDayOfMonth(), YearMonth.from(today), cardId));

        MvcTestResult invoice = get("/api/v1/cards/" + cardId + "/invoices/current");

        assertThat(invoice).bodyJson().extractingPath("$.limit.used").isEqualTo(870.0);
        assertThat(invoice).bodyJson().extractingPath("$.limit.available").isEqualTo(1130.0);
    }

    @Test
    void shouldShowExpensesOutsideCardsInProjection() {
        post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":1500.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(openMonth));

        MvcTestResult projection = get("/api/v1/invoices/projection?months=4");

        assertThat(projection).bodyJson()
                .extractingPath("$.months[?(@.statementMonth == '" + openMonth + "')].otherFixedExpenses")
                .asArray().containsExactly(1500.0);
        assertThat(projection).bodyJson()
                .extractingPath("$.months[?(@.statementMonth == '" + openMonth + "')].total")
                .asArray().containsExactly(2050.0);
    }

    /** Faturas vigentes mais as contas fora do cartão do mês, somadas por categoria (D-159). */
    @Test
    void shouldSumCurrentInvoicesByCategory() throws Exception {
        String categoryId = read(post("/api/v1/categories", "{\"name\":\"Feira\"}"), "$.id");
        post("/api/v1/purchases", purchase("Feira da semana", "50.00", 1, LocalDate.now(TimeConfig.ZONE))
                .replace("\"description\"", "\"categoryId\":\"" + categoryId + "\",\"description\""));
        post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":1500.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(YearMonth.now(TimeConfig.ZONE)));

        MvcTestResult result = get("/api/v1/invoices/current/categories");

        assertThat(result).hasStatusOk();
        assertThat(result).bodyJson().extractingPath("$.total").isEqualTo(2100.0);
        // Sem categoria, o maior grupo: R$ 100 (1ª parcela do notebook) + R$ 450 + R$ 1.500 do aluguel.
        assertThat(result).bodyJson().extractingPath("$.categories[0].categoryId").isNull();
        assertThat(result).bodyJson().extractingPath("$.categories[0].total").isEqualTo(2050.0);
        assertThat(result).bodyJson().extractingPath("$.categories[0].itemCount").isEqualTo(3);
        assertThat(result).bodyJson().extractingPath("$.categories[1].categoryId").isEqualTo(categoryId);
        assertThat(result).bodyJson().extractingPath("$.categories[1].total").isEqualTo(50.0);
    }

    @Test
    void shouldRejectInvalidProjectionRange() {
        assertThat(get("/api/v1/invoices/projection?months=0")).hasStatus(400);
        assertThat(get("/api/v1/invoices/projection?months=25")).hasStatus(400);
    }

    @Test
    void shouldRejectInvalidMonth() {
        assertThat(get("/api/v1/cards/" + cardId + "/invoices/2027-13")).hasStatus(400);
    }

    @Test
    void shouldNotShowAnotherUsersInvoice() throws Exception {
        String otherUser = registerAndGetAuthorization(mvc);

        assertThat(mvc.get().uri("/api/v1/cards/" + cardId + "/invoices/current")
                .header(HttpHeaders.AUTHORIZATION, otherUser))
                .hasStatus(404);
        assertThat(mvc.get().uri("/api/v1/invoices/projection?months=1")
                .header(HttpHeaders.AUTHORIZATION, otherUser))
                .bodyJson().extractingPath("$.months[0].cards").asArray().isEmpty();
        assertThat(mvc.get().uri("/api/v1/invoices/current/categories")
                .header(HttpHeaders.AUTHORIZATION, otherUser))
                .bodyJson().extractingPath("$.categories").asArray().isEmpty();
    }

    private String purchase(String description, String total, int installments, LocalDate date) {
        return """
                {"cardId":"%s","description":"%s","totalAmount":%s,
                 "installmentCount":%d,"purchaseDate":"%s"}""".formatted(cardId, description, total, installments, date);
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult get(String uri) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }
}
