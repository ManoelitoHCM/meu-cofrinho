package com.meucofrinho.purchase;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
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

import com.meucofrinho.Simultaneous;
import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.UsageLimits;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PurchaseIntegrationTest {

    /** Cartão que vence dia 10 e fecha 7 dias antes (dia 3): compra em 10/12/2026 cai na fatura de janeiro de 2027. */
    private static final String CARD = """
            {"name":"Nubank","brand":"MASTERCARD","creditLimit":5000.00,"dueDay":10,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String authorization;
    private String cardId;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
        cardId = read(post("/api/v1/cards", CARD, authorization), "$.id");
    }

    @Test
    void shouldCreatePurchaseWithInstallments() {
        MvcTestResult result = post("/api/v1/purchases", purchase(cardId, "100.00", 3), authorization);

        assertThat(result).hasStatus(201);
        assertThat(result).bodyJson().extractingPath("$.installments").asArray().hasSize(3);
        assertThat(result).bodyJson().extractingPath("$.installments[0].amount").isEqualTo(33.33);
        assertThat(result).bodyJson().extractingPath("$.installments[2].amount").isEqualTo(33.34);
        assertThat(result).bodyJson().extractingPath("$.installments[0].statementMonth").isEqualTo("2027-01");
        assertThat(result).bodyJson().extractingPath("$.installments[2].statementMonth").isEqualTo("2027-03");
    }

    @Test
    void shouldNotDuplicateWhenIdempotencyKeyIsRepeated() throws Exception {
        String key = UUID.randomUUID().toString();

        String firstId = read(postWithKey(purchase(cardId, "100.00", 1), key), "$.id");
        String secondId = read(postWithKey(purchase(cardId, "100.00", 1), key), "$.id");

        assertThat(secondId).isEqualTo(firstId);
        assertThat(get("/api/v1/purchases")).bodyJson().extractingPath("$.totalElements").isEqualTo(1);
    }

    /** O reenvio que chega junto com o original não duplica a compra nem vira erro interno (D-231). */
    @Test
    void shouldNotDuplicateWhenTheSameKeyArrivesAtTheSameTime() throws Exception {
        String key = UUID.randomUUID().toString();

        assertThat(Simultaneous.statuses(8, i -> postWithKey(purchase(cardId, "100.00", 1), key)))
                .contains(201).allMatch(status -> status == 201 || status == 409);
        assertThat(get("/api/v1/purchases")).bodyJson().extractingPath("$.totalElements").isEqualTo(1);
    }

    /** No limite da conta (D-229) não entra compra nova, mas o reenvio e a edição das que já existem funcionam. */
    @Test
    void shouldLimitPurchasesPerAccount() throws Exception {
        insertPurchases(UsageLimits.PURCHASES - 1);
        String key = UUID.randomUUID().toString();
        String lastId = read(postWithKey(purchase(cardId, "100.00", 1), key), "$.id");

        assertThat(post("/api/v1/purchases", purchase(cardId, "100.00", 1), authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Você chegou ao limite de 1.000 compras por conta.");

        assertThat(read(postWithKey(purchase(cardId, "100.00", 1), key), "$.id")).isEqualTo(lastId);
        assertThat(put("/api/v1/purchases/" + lastId, purchase(cardId, "50.00", 1))).hasStatusOk();
    }

    @Test
    void shouldUpdatePurchaseAndRegenerateInstallments() throws Exception {
        String id = read(post("/api/v1/purchases", purchase(cardId, "100.00", 3), authorization), "$.id");

        assertThat(put("/api/v1/purchases/" + id, purchase(cardId, "100.00", 5)))
                .hasStatusOk()
                .bodyJson().extractingPath("$.installments").asArray().hasSize(5);
        assertThat(put("/api/v1/purchases/" + id, purchase(cardId, "100.00", 2)))
                .hasStatusOk()
                .bodyJson().extractingPath("$.installments[1].amount").isEqualTo(50.0);
    }

    /** Mudar o vencimento do cartão recalcula a fatura das compras já lançadas (D-156). */
    @Test
    void shouldRecalculateInstallmentsWhenCardBillingCycleChanges() throws Exception {
        String id = read(post("/api/v1/purchases", purchase(cardId, "100.00", 2), authorization), "$.id");

        // Vencimento dia 20, fecha dia 13: a compra de 10/12 passa a cair na fatura de dezembro.
        assertThat(put("/api/v1/cards/" + cardId, CARD.replace("\"dueDay\":10", "\"dueDay\":20"))).hasStatusOk();

        MvcTestResult result = get("/api/v1/purchases/" + id);
        assertThat(result).bodyJson().extractingPath("$.installments[0].statementMonth").isEqualTo("2026-12");
        assertThat(result).bodyJson().extractingPath("$.installments[1].statementMonth").isEqualTo("2027-01");
    }

    @Test
    void shouldListWithFilterByCard() throws Exception {
        String otherCardId = read(post("/api/v1/cards", CARD.replace("Nubank", "Inter"), authorization), "$.id");
        post("/api/v1/purchases", purchase(cardId, "10.00", 1), authorization);
        post("/api/v1/purchases", purchase(otherCardId, "20.00", 1), authorization);

        assertThat(get("/api/v1/purchases")).bodyJson().extractingPath("$.totalElements").isEqualTo(2);
        assertThat(get("/api/v1/purchases?cardId=" + otherCardId))
                .bodyJson().extractingPath("$.content[0].totalAmount").isEqualTo(20.0);
    }

    /** Ordenação por valor e por descrição, sem diferenciar maiúsculas (D-158). */
    @Test
    void shouldSortByAmountAndDescription() {
        post("/api/v1/purchases", purchase(cardId, "Notebook", "100.00"), authorization);
        post("/api/v1/purchases", purchase(cardId, "abacaxi", "10.00"), authorization);
        post("/api/v1/purchases", purchase(cardId, "Zebra", "50.00"), authorization);

        assertThat(get("/api/v1/purchases?sort=totalAmount,desc"))
                .bodyJson().extractingPath("$.content[*].description").asArray()
                .containsExactly("Notebook", "Zebra", "abacaxi");
        assertThat(get("/api/v1/purchases?sort=totalAmount,asc"))
                .bodyJson().extractingPath("$.content[*].description").asArray()
                .containsExactly("abacaxi", "Zebra", "Notebook");
        assertThat(get("/api/v1/purchases?sort=description,asc"))
                .bodyJson().extractingPath("$.content[*].description").asArray()
                .containsExactly("abacaxi", "Notebook", "Zebra");
    }

    /** Mesma data e mesmo valor: o desempate pelo id impede repetir ou pular compras entre páginas. */
    @Test
    void shouldNotRepeatPurchasesAcrossPagesWhenSortValuesTie() {
        for (int i = 0; i < 5; i++) {
            post("/api/v1/purchases", purchase(cardId, "Café", "10.00"), authorization);
        }

        Set<Object> ids = new HashSet<>();
        for (int page = 0; page < 3; page++) {
            MvcTestResult result = get("/api/v1/purchases?sort=totalAmount,desc&size=2&page=" + page);
            assertThat(result).bodyJson().extractingPath("$.content[*].id").asArray()
                    .allSatisfy(id -> assertThat(ids.add(id)).isTrue());
        }
        assertThat(ids).hasSize(5);
    }

    @Test
    void shouldRejectSortByFieldNotAllowed() {
        assertThat(get("/api/v1/purchases?sort=userId")).hasStatus(400)
                .bodyJson().extractingPath("$.title").isEqualTo("Ordenação inválida");
        assertThat(get("/api/v1/purchases?sort=idempotencyKey,desc")).hasStatus(400);
    }

    @Test
    void shouldFilterByCategoryOrWithoutCategory() throws Exception {
        String categoryId = read(post("/api/v1/categories", "{\"name\":\"Mercado\"}", authorization), "$.id");
        post("/api/v1/purchases", purchase(cardId, "Feira", "30.00").replace("\"description\"",
                "\"categoryId\":\"" + categoryId + "\",\"description\""), authorization);
        post("/api/v1/purchases", purchase(cardId, "Presente", "80.00"), authorization);

        assertThat(get("/api/v1/purchases?categoryId=" + categoryId))
                .bodyJson().extractingPath("$.content[*].description").asArray().containsExactly("Feira");
        assertThat(get("/api/v1/purchases?withoutCategory=true"))
                .bodyJson().extractingPath("$.content[*].description").asArray().containsExactly("Presente");
        assertThat(get("/api/v1/purchases?withoutCategory=true&categoryId=" + categoryId)).hasStatus(422);
    }

    @Test
    void shouldRejectCardFromAnotherUser() throws Exception {
        String otherUser = registerAndGetAuthorization(mvc);
        String othersCard = read(post("/api/v1/cards", CARD, otherUser), "$.id");

        assertThat(post("/api/v1/purchases", purchase(othersCard, "100.00", 1), authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Cartão não encontrado.");
    }

    @Test
    void shouldNotAccessAnotherUsersPurchase() throws Exception {
        String id = read(post("/api/v1/purchases", purchase(cardId, "100.00", 1), authorization), "$.id");
        String otherUser = registerAndGetAuthorization(mvc);

        assertThat(mvc.get().uri("/api/v1/purchases/" + id).header(HttpHeaders.AUTHORIZATION, otherUser))
                .hasStatus(404);
        assertThat(mvc.delete().uri("/api/v1/purchases/" + id).header(HttpHeaders.AUTHORIZATION, otherUser))
                .hasStatus(404);
    }

    @Test
    void shouldBlockDeletingCardWithPurchases() {
        post("/api/v1/purchases", purchase(cardId, "100.00", 1), authorization);

        assertThat(mvc.delete().uri("/api/v1/cards/" + cardId).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(409);
    }

    @Test
    void shouldKeepPurchaseWithoutCategoryWhenCategoryIsDeleted() throws Exception {
        String categoryId = read(post("/api/v1/categories", "{\"name\":\"Mercado\"}", authorization), "$.id");
        String body = purchase(cardId, "100.00", 1).replace("\"description\"",
                "\"categoryId\":\"" + categoryId + "\",\"description\"");
        String id = read(post("/api/v1/purchases", body, authorization), "$.id");

        mvc.delete().uri("/api/v1/categories/" + categoryId).header(HttpHeaders.AUTHORIZATION, authorization)
                .exchange();

        assertThat(get("/api/v1/purchases/" + id)).hasStatusOk()
                .bodyJson().extractingPath("$.categoryId").isNull();
    }

    @Test
    void shouldRejectTooManyInstallments() {
        assertThat(post("/api/v1/purchases", purchase(cardId, "100.00", 25), authorization))
                .hasStatus(400)
                .bodyJson().extractingPath("$.errors.installmentCount").isNotNull();
    }

    private static String purchase(String cardId, String total, int installments) {
        return """
                {"cardId":"%s","description":"Notebook","totalAmount":%s,
                 "installmentCount":%d,"purchaseDate":"2026-12-10"}""".formatted(cardId, total, installments);
    }

    private static String purchase(String cardId, String description, String total) {
        return """
                {"cardId":"%s","description":"%s","totalAmount":%s,
                 "installmentCount":1,"purchaseDate":"2026-12-10"}""".formatted(cardId, description, total);
    }

    private MvcTestResult post(String uri, String json, String authorization) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    /** Direto no banco: pela API seriam centenas de chamadas. */
    private void insertPurchases(int count) {
        jdbc.update("""
                INSERT INTO purchases (id, user_id, card_id, description, total_amount, installment_count,
                                       purchase_date, created_at, updated_at)
                SELECT gen_random_uuid(), c.user_id, c.id, 'Compra', 10, 1, DATE '2026-12-10', now(), now()
                FROM cards c, generate_series(1, ?)
                WHERE c.id = ?""", count, UUID.fromString(cardId));
    }

    private MvcTestResult postWithKey(String json, String key) {
        return mvc.post().uri("/api/v1/purchases").header(HttpHeaders.AUTHORIZATION, authorization)
                .header("Idempotency-Key", key)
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
