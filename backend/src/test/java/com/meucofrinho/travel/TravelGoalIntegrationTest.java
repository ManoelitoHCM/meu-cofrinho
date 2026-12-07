package com.meucofrinho.travel;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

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
class TravelGoalIntegrationTest {

    /** As contas dependem do mês atual: as datas do teste são relativas a hoje. */
    private static final LocalDate TODAY = LocalDate.now(TimeConfig.ZONE);
    /** Viagem daqui a 6 meses: 6 meses para juntar. */
    private static final String TRIP = """
            {"name":"Chile","targetAmount":6000.00,"travelDate":"%s"}""".formatted(TODAY.plusMonths(6));

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldCreateUpdateListAndDeleteGoal() throws Exception {
        MvcTestResult created = post("/api/v1/travel-goals", TRIP, authorization);
        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.monthlyAmount").isEqualTo(1000.0);
        assertThat(created).bodyJson().extractingPath("$.monthsLeft").isEqualTo(6);
        assertThat(created).bodyJson().extractingPath("$.status").isEqualTo("ACTIVE");
        String id = read(created, "$.id");

        assertThat(put("/api/v1/travel-goals/" + id, TRIP.replace("Chile", "Chile e Argentina")))
                .hasStatusOk()
                .bodyJson().extractingPath("$.name").isEqualTo("Chile e Argentina");
        assertThat(get("/api/v1/travel-goals")).bodyJson().extractingPath("$.content.length()").isEqualTo(1);

        assertThat(delete("/api/v1/travel-goals/" + id)).hasStatus(204);
        assertThat(get("/api/v1/travel-goals/" + id)).hasStatus(404);
    }

    @Test
    void shouldTrackDeposits() throws Exception {
        String id = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        String deposits = "/api/v1/travel-goals/" + id + "/deposits";

        String thisMonth = read(post(deposits, deposit("1500.00", TODAY), authorization), "$.id");
        post(deposits, deposit("600.00", TODAY.minusMonths(1)), authorization);

        MvcTestResult goal = get("/api/v1/travel-goals/" + id);
        assertThat(goal).bodyJson().extractingPath("$.saved").isEqualTo(2100.0);
        assertThat(goal).bodyJson().extractingPath("$.savedThisMonth").isEqualTo(1500.0);
        assertThat(goal).bodyJson().extractingPath("$.remaining").isEqualTo(3900.0);
        // Parcela pelo que faltava no começo do mês: (6000 - 600) / 6.
        assertThat(goal).bodyJson().extractingPath("$.monthlyAmount").isEqualTo(900.0);
        // A lista também traz os totais: mesma conta, uma consulta para todas as metas.
        assertThat(get("/api/v1/travel-goals")).bodyJson().extractingPath("$.content[0].saved").isEqualTo(2100.0);

        // O mais recente primeiro.
        assertThat(get(deposits)).bodyJson().extractingPath("$.content[0].amount").isEqualTo(1500.0);

        assertThat(delete(deposits + "/" + thisMonth)).hasStatus(204);
        assertThat(get("/api/v1/travel-goals/" + id)).bodyJson().extractingPath("$.saved").isEqualTo(600.0);
    }

    @Test
    void shouldBeReachedWhenDepositsCoverTheTarget() throws Exception {
        String id = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        post("/api/v1/travel-goals/" + id + "/deposits", deposit("6000.00", TODAY), authorization);

        MvcTestResult goal = get("/api/v1/travel-goals/" + id);
        assertThat(goal).bodyJson().extractingPath("$.status").isEqualTo("REACHED");
        assertThat(goal).bodyJson().extractingPath("$.monthlyAmount").isEqualTo(0.0);
    }

    @Test
    void shouldRejectPastTravelDateAndFutureDeposit() throws Exception {
        assertThat(post("/api/v1/travel-goals", TRIP.replace(TODAY.plusMonths(6).toString(),
                TODAY.minusDays(1).toString()), authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("A data da viagem já passou.");

        String id = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        assertThat(post("/api/v1/travel-goals/" + id + "/deposits", deposit("100.00", TODAY.plusDays(1)),
                authorization))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo("O aporte não pode ter data futura.");
    }

    @Test
    void shouldRejectInvalidGoal() {
        assertThat(post("/api/v1/travel-goals", TRIP.replace("6000.00", "0"), authorization)).hasStatus(400);
        assertThat(post("/api/v1/travel-goals", TRIP.replace("\"Chile\"", "\" \""), authorization)).hasStatus(400);
    }

    /** Outra pessoa não vê a meta nem mexe nos aportes dela: tudo responde 404, como se não existisse. */
    @Test
    void shouldNotAccessAnotherUsersGoalOrDeposits() throws Exception {
        String id = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        String deposits = "/api/v1/travel-goals/" + id + "/deposits";
        String depositId = read(post(deposits, deposit("100.00", TODAY), authorization), "$.id");
        String intruder = registerAndGetAuthorization(mvc);

        assertThat(mvc.get().uri("/api/v1/travel-goals/" + id).header(HttpHeaders.AUTHORIZATION, intruder))
                .hasStatus(404);
        assertThat(mvc.get().uri(deposits).header(HttpHeaders.AUTHORIZATION, intruder)).hasStatus(404);
        assertThat(post(deposits, deposit("100.00", TODAY), intruder)).hasStatus(404);
        assertThat(mvc.delete().uri(deposits + "/" + depositId).header(HttpHeaders.AUTHORIZATION, intruder))
                .hasStatus(404);
        assertThat(mvc.get().uri("/api/v1/travel-goals").header(HttpHeaders.AUTHORIZATION, intruder))
                .bodyJson().extractingPath("$.content.length()").isEqualTo(0);

        // O aporte continua lá.
        assertThat(get("/api/v1/travel-goals/" + id)).bodyJson().extractingPath("$.saved").isEqualTo(100.0);
    }

    /** O aporte de uma meta não é apagado pela rota de outra meta, nem da mesma pessoa. */
    @Test
    void shouldNotDeleteDepositThroughAnotherGoal() throws Exception {
        String first = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        String second = read(post("/api/v1/travel-goals", TRIP, authorization), "$.id");
        String depositId = read(post("/api/v1/travel-goals/" + first + "/deposits", deposit("100.00", TODAY),
                authorization), "$.id");

        assertThat(delete("/api/v1/travel-goals/" + second + "/deposits/" + depositId))
                .hasStatus(404)
                .bodyJson().extractingPath("$.detail").isEqualTo("Aporte não encontrado.");
    }

    private static String deposit(String amount, LocalDate date) {
        return """
                {"amount":%s,"depositDate":"%s"}""".formatted(amount, date);
    }

    private MvcTestResult get(String uri) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult post(String uri, String json, String authorizationHeader) {
        return mvc.post().uri(uri)
                .header(HttpHeaders.AUTHORIZATION, authorizationHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .exchange();
    }

    private MvcTestResult put(String uri, String json) {
        return mvc.put().uri(uri)
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .exchange();
    }

    private MvcTestResult delete(String uri) {
        return mvc.delete().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }
}
