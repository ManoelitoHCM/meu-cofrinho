package com.meucofrinho.card;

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
import com.meucofrinho.shared.UsageLimits;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CardIntegrationTest {

    private static final String NUBANK = """
            {"name":"Nubank","brand":"MASTERCARD","creditLimit":5000.00,
             "monthlyBudget":1500.00,"dueDay":10,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    /** Cada teste ganha um usuário novo, então os dados de um teste não aparecem em outro. */
    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldCreateCardAndReturnLocation() {
        MvcTestResult result = post(NUBANK, authorization);

        assertThat(result).hasStatus(201);
        assertThat(result).headers().containsHeader(HttpHeaders.LOCATION);
        assertThat(result).bodyJson().extractingPath("$.name").isEqualTo("Nubank");
        assertThat(result).bodyJson().extractingPath("$.brand").isEqualTo("MASTERCARD");
    }

    @Test
    void shouldGetUpdateAndDeleteCard() throws Exception {
        String id = read(post(NUBANK, authorization), "$.id");

        assertThat(get("/api/v1/cards/" + id, authorization)).hasStatusOk();

        String updated = NUBANK.replace("\"Nubank\"", "\"Nubank Ultravioleta\"");
        assertThat(mvc.put().uri("/api/v1/cards/" + id).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(updated))
                .hasStatusOk()
                .bodyJson().extractingPath("$.name").isEqualTo("Nubank Ultravioleta");

        assertThat(mvc.delete().uri("/api/v1/cards/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(204);
        assertThat(get("/api/v1/cards/" + id, authorization)).hasStatus(404);
    }

    @Test
    void shouldListOnlyOwnCardsWithPagination() throws Exception {
        post(NUBANK, authorization);
        post(NUBANK.replace("Nubank", "Inter"), authorization);
        post(NUBANK.replace("Nubank", "C6"), authorization);
        post(NUBANK.replace("Nubank", "Cartão de outra pessoa"), registerAndGetAuthorization(mvc));

        MvcTestResult page = get("/api/v1/cards?size=2", authorization);

        assertThat(page).hasStatusOk();
        assertThat(page).bodyJson().extractingPath("$.content").asArray().hasSize(2);
        assertThat(page).bodyJson().extractingPath("$.totalElements").isEqualTo(3);
        // Sem sort explícito, a listagem vem por nome: C6, Inter, Nubank.
        assertThat(page).bodyJson().extractingPath("$.content[0].name").isEqualTo("C6");
    }

    /** IDOR: com o id do cartão de outra pessoa, nada pode ser lido, alterado ou apagado. */
    @Test
    void shouldNotAccessAnotherUsersCard() throws Exception {
        String otherUser = registerAndGetAuthorization(mvc);
        String id = read(post(NUBANK, otherUser), "$.id");

        assertThat(get("/api/v1/cards/" + id, authorization)).hasStatus(404);
        assertThat(mvc.put().uri("/api/v1/cards/" + id).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(NUBANK)).hasStatus(404);
        assertThat(mvc.delete().uri("/api/v1/cards/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(404);
        assertThat(get("/api/v1/cards/" + id, otherUser)).hasStatusOk();
    }

    @Test
    void shouldRejectBudgetAboveCreditLimit() {
        String budgetTooHigh = NUBANK.replace("1500.00", "9000.00");

        assertThat(post(budgetTooHigh, authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("O teto mensal não pode ser maior que o limite do cartão.");
    }

    @Test
    void shouldAcceptCardWithoutBudget() {
        String withoutBudget = NUBANK.replace("\"monthlyBudget\":1500.00,", "");

        assertThat(post(withoutBudget, authorization)).hasStatus(201);
    }

    @Test
    void shouldRejectInvalidFields() {
        String invalid = """
                {"name":"","brand":"MASTERCARD","creditLimit":-1,"dueDay":0,"closingDaysBeforeDue":16}""";

        assertThat(post(invalid, authorization))
                .hasStatus(400)
                .bodyJson().extractingPath("$.errors").asMap()
                .containsKeys("name", "creditLimit", "dueDay", "closingDaysBeforeDue");
    }

    @Test
    void shouldRejectUnknownBrand() {
        assertThat(post(NUBANK.replace("MASTERCARD", "DINERS"), authorization)).hasStatus(400);
    }

    @Test
    void shouldRejectSortByUnknownField() {
        assertThat(get("/api/v1/cards?sort=password", authorization))
                .hasStatus(400)
                .bodyJson().extractingPath("$.title").isEqualTo("Ordenação inválida");
    }

    /** Quantidade máxima por conta: um script não enche o banco de cartões (D-177). */
    @Test
    void shouldLimitCardsPerAccount() {
        for (int i = 0; i < UsageLimits.CARDS; i++) {
            assertThat(post(NUBANK, authorization)).hasStatus(201);
        }

        assertThat(post(NUBANK, authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("Você chegou ao limite de 30 cartões por conta.");
    }

    @Test
    void shouldRequireAuthentication() {
        assertThat(mvc.get().uri("/api/v1/cards")).hasStatus(401);
    }

    private MvcTestResult post(String json, String authorization) {
        return mvc.post().uri("/api/v1/cards").header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult get(String uri, String authorization) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }
}
