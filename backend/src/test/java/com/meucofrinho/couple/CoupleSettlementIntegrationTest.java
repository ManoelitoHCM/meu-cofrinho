package com.meucofrinho.couple;

import static com.meucofrinho.TestUsers.read;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;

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

/**
 * Acerto do casal (D-203) e divisão pela renda (D-204). Além das contas, os testes conferem o que cada
 * um vê do outro: só o total pago nas categorias do casal, e a porcentagem só com o aceite dos dois.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CoupleSettlementIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";
    private static final YearMonth THIS_MONTH = YearMonth.now(TimeConfig.ZONE);
    private static final String SETTLEMENT = "/api/v1/couple/settlement";

    @Autowired
    MockMvcTester mvc;

    private final String run = UUID.randomUUID().toString();

    private String ana;
    private String bruno;

    @BeforeEach
    void setUp() throws Exception {
        ana = register("Ana");
        bruno = register("Bruno");
    }

    @Test
    void shouldRequireALink() throws Exception {
        String carla = register("Carla");

        assertThat(get(SETTLEMENT, carla)).hasStatus(409)
                .bodyJson().extractingPath("$.detail").isEqualTo("Você não está vinculado a ninguém.");
        assertThat(put("/api/v1/couple/income-split", "{\"shareIncome\":true}", carla)).hasStatus(409);
    }

    @Test
    void shouldWaitUntilBothChooseTheirCategories() throws Exception {
        link(ana, bruno);
        expense(ana, "300.00", category(ana, "Mercado", true));

        MvcTestResult anaView = get(SETTLEMENT, ana);
        assertThat(anaView).hasStatusOk();
        assertThat(anaView).bodyJson().extractingPath("$.month").isEqualTo(THIS_MONTH.toString());
        assertThat(anaView).bodyJson().extractingPath("$.partnerName").isEqualTo("Bruno");
        assertThat(anaView).bodyJson().extractingPath("$.myCategoriesChosen").isEqualTo(true);
        assertThat(anaView).bodyJson().extractingPath("$.partnerCategoriesChosen").isEqualTo(false);
        assertThat(anaView).bodyJson().extractingPath("$.myPaid").isEqualTo(300.0);
        assertThat(anaView).bodyJson().extractingPath("$.partnerPaid").isNull();
        assertThat(anaView).bodyJson().extractingPath("$.balance").isNull();

        // Bruno ainda não marcou nada: vê o total da Ana (ela marcou), mas a divisão espera por ele.
        MvcTestResult brunoView = get(SETTLEMENT, bruno);
        assertThat(brunoView).bodyJson().extractingPath("$.myCategoriesChosen").isEqualTo(false);
        assertThat(brunoView).bodyJson().extractingPath("$.myPaid").isEqualTo(0.0);
        assertThat(brunoView).bodyJson().extractingPath("$.partnerPaid").isEqualTo(300.0);
        assertThat(brunoView).bodyJson().extractingPath("$.myPart").isNull();
    }

    @Test
    void shouldSplitInHalfAndShowOnlyThePartnersTotal() throws Exception {
        link(ana, bruno);
        expense(ana, "300.00", category(ana, "Mercado", true));
        expense(ana, "500.00", category(ana, "Lazer", false));
        expense(ana, "70.00", null);
        expense(bruno, "100.00", category(bruno, "Casa", true));

        MvcTestResult anaView = get(SETTLEMENT, ana);
        assertThat(anaView).bodyJson().extractingPath("$.myPaid").isEqualTo(300.0);
        assertThat(anaView).bodyJson().extractingPath("$.partnerPaid").isEqualTo(100.0);
        assertThat(anaView).bodyJson().extractingPath("$.byIncome").isEqualTo(false);
        assertThat(anaView).bodyJson().extractingPath("$.mySharePercent").isEqualTo(50.0);
        assertThat(anaView).bodyJson().extractingPath("$.myPart").isEqualTo(200.0);
        assertThat(anaView).bodyJson().extractingPath("$.partnerPart").isEqualTo(200.0);
        assertThat(anaView).bodyJson().extractingPath("$.balance").isEqualTo(100.0);
        assertThat(anaView).bodyJson().extractingPath("$.myCategories.length()").isEqualTo(1);
        assertThat(anaView).bodyJson().extractingPath("$.myCategories[0].name").isEqualTo("Mercado");

        // O mesmo acerto do outro lado, e nada das categorias da Ana.
        MvcTestResult brunoView = get(SETTLEMENT, bruno);
        assertThat(brunoView).bodyJson().extractingPath("$.balance").isEqualTo(-100.0);
        assertThat(brunoView).bodyJson().extractingPath("$.myCategories.length()").isEqualTo(1);
        assertThat(brunoView).bodyJson().extractingPath("$.myCategories[0].name").isEqualTo("Casa");
        assertThat(brunoView.getResponse().getContentAsString()).doesNotContain("Mercado", "Lazer");
    }

    @Test
    void shouldSplitByIncomeOnlyWhenBothAgree() throws Exception {
        link(ana, bruno);
        income(ana, "6000.00");
        income(bruno, "4000.00");
        category(ana, "Mercado", true);
        expense(bruno, "1000.00", category(bruno, "Casa", true));

        MvcTestResult anaAgrees = put("/api/v1/couple/income-split", "{\"shareIncome\":true}", ana);
        assertThat(anaAgrees).hasStatusOk();
        assertThat(anaAgrees).bodyJson().extractingPath("$.sharingIncome").isEqualTo(true);
        assertThat(anaAgrees).bodyJson().extractingPath("$.partnerSharingIncome").isEqualTo(false);

        // Só a Ana aceitou: continua meio a meio, sem porcentagem da renda.
        MvcTestResult half = get(SETTLEMENT, ana);
        assertThat(half).bodyJson().extractingPath("$.incomeSplitAgreed").isEqualTo(false);
        assertThat(half).bodyJson().extractingPath("$.mySharePercent").isEqualTo(50.0);
        assertThat(half).bodyJson().extractingPath("$.balance").isEqualTo(-500.0);

        assertThat(put("/api/v1/couple/income-split", "{\"shareIncome\":true}", bruno)).hasStatusOk();

        MvcTestResult anaView = get(SETTLEMENT, ana);
        assertThat(anaView).bodyJson().extractingPath("$.incomeSplitAgreed").isEqualTo(true);
        assertThat(anaView).bodyJson().extractingPath("$.byIncome").isEqualTo(true);
        assertThat(anaView).bodyJson().extractingPath("$.mySharePercent").isEqualTo(60.0);
        assertThat(anaView).bodyJson().extractingPath("$.myPart").isEqualTo(600.0);
        assertThat(anaView).bodyJson().extractingPath("$.balance").isEqualTo(-600.0);
        MvcTestResult brunoView = get(SETTLEMENT, bruno);
        assertThat(brunoView).bodyJson().extractingPath("$.mySharePercent").isEqualTo(40.0);
        assertThat(brunoView).bodyJson().extractingPath("$.balance").isEqualTo(600.0);

        // A meta de viagem dividida segue a mesma proporção: 2400 em 4 meses = 600, 360 e 240.
        String trip = """
                {"name":"Chile","targetAmount":2400.00,"travelDate":"%s","shared":true}"""
                .formatted(LocalDate.now(TimeConfig.ZONE).plusMonths(4).withDayOfMonth(15));
        MvcTestResult goal = post("/api/v1/travel-goals", trip, ana);
        assertThat(goal).hasStatus(201);
        assertThat(goal).bodyJson().extractingPath("$.myMonthlyAmount").isEqualTo(360.0);
        assertThat(goal).bodyJson().extractingPath("$.mySharePercent").isEqualTo(60.0);
        MvcTestResult brunoGoals = get("/api/v1/travel-goals", bruno);
        assertThat(brunoGoals).bodyJson().extractingPath("$.content[0].myMonthlyAmount").isEqualTo(240.0);
        assertThat(brunoGoals).bodyJson().extractingPath("$.content[0].mySharePercent").isEqualTo(40.0);

        // Um dos dois volta atrás: meio a meio de novo, no acerto e na meta.
        assertThat(put("/api/v1/couple/income-split", "{\"shareIncome\":false}", bruno)).hasStatusOk();
        assertThat(get(SETTLEMENT, ana)).bodyJson().extractingPath("$.mySharePercent").isEqualTo(50.0);
        assertThat(get("/api/v1/travel-goals", bruno)).bodyJson()
                .extractingPath("$.content[0].myMonthlyAmount").isEqualTo(300.0);
    }

    @Test
    void shouldRejectAMonthThatHasNotStarted() throws Exception {
        link(ana, bruno);

        assertThat(get(SETTLEMENT + "?month=" + THIS_MONTH.plusMonths(1), ana)).hasStatus(422);
        assertThat(get(SETTLEMENT + "?month=" + THIS_MONTH.minusMonths(1), ana)).hasStatusOk();
    }

    @Test
    void shouldKeepTheCoupleFlagWhenTheRequestOmitsIt() throws Exception {
        String id = category(ana, "Mercado", true);

        MvcTestResult renamed = put("/api/v1/categories/" + id, "{\"name\":\"Supermercado\"}", ana);
        assertThat(renamed).hasStatusOk();
        assertThat(renamed).bodyJson().extractingPath("$.sharedWithCouple").isEqualTo(true);
        assertThat(put("/api/v1/categories/" + id, "{\"name\":\"Supermercado\",\"sharedWithCouple\":false}", ana))
                .bodyJson().extractingPath("$.sharedWithCouple").isEqualTo(false);

        assertThat(post("/api/v1/categories", "{\"name\":\"Lazer\"}", ana))
                .bodyJson().extractingPath("$.sharedWithCouple").isEqualTo(false);
    }

    private void link(String inviter, String invited) throws Exception {
        String code = read(post("/api/v1/couple/invite", "", inviter), "$.code");
        assertThat(post("/api/v1/couple/join", "{\"code\":\"%s\"}".formatted(code), invited)).hasStatusOk();
    }

    private String category(String authorization, String name, boolean couple) throws Exception {
        MvcTestResult created = post("/api/v1/categories",
                "{\"name\":\"%s\",\"sharedWithCouple\":%s}".formatted(name, couple), authorization);
        assertThat(created).hasStatus(201);
        return read(created, "$.id");
    }

    /** Conta fora do cartão que vence neste mês: entra no total do mês, como na projeção. */
    private void expense(String authorization, String amount, String categoryId) {
        String category = categoryId == null ? "" : ",\"categoryId\":\"%s\"".formatted(categoryId);
        assertThat(post("/api/v1/fixed-expenses", """
                {"name":"Conta","amount":%s,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"%s}"""
                .formatted(amount, THIS_MONTH, category), authorization)).hasStatus(201);
    }

    private void income(String authorization, String amount) {
        assertThat(post("/api/v1/incomes", """
                {"name":"Salário","amount":%s,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(amount, THIS_MONTH), authorization)).hasStatus(201);
    }

    private MvcTestResult get(String uri, String authorization) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult put(String uri, String json, String authorization) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult post(String uri, String json, String authorization) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization);
        if (!json.isEmpty()) {
            request.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return request.exchange();
    }

    private String register(String name) throws Exception {
        MvcTestResult result = mvc.post().uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"%s\",\"email\":\"%s\",\"password\":\"%s\"}"
                        .formatted(name, name.toLowerCase() + "-" + run + "@teste.com", PASSWORD))
                .exchange();
        return "Bearer " + read(result, "$.accessToken");
    }
}
