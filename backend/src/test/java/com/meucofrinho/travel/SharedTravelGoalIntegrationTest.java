package com.meucofrinho.travel;

import static com.meucofrinho.TestUsers.read;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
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

import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.TimeConfig;

/**
 * Meta de viagem do casal (D-190, D-191). Além do caminho normal, faz o papel de quem tenta abusar:
 * parceiro querendo alterar a meta do outro ou apagar o aporte dele, terceira pessoa, ex-parceiro e
 * parceiro novo de quem dividiu a meta com outra pessoa.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class SharedTravelGoalIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";
    private static final LocalDate TODAY = LocalDate.now(TimeConfig.ZONE);

    /** Viagem daqui a 4 meses: guarda-se neste mês e nos 3 seguintes, 2400 / 4 = 600 por mês. */
    private static final String SHARED_TRIP = """
            {"name":"Chile","targetAmount":2400.00,"travelDate":"%s","shared":true}"""
            .formatted(TODAY.plusMonths(4).withDayOfMonth(15));

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    TravelExporter exporter;

    private final String run = UUID.randomUUID().toString();

    private String ana;
    private String bruno;
    private String carla;

    @BeforeEach
    void setUp() throws Exception {
        ana = register("Ana");
        bruno = register("Bruno");
        carla = register("Carla");
        link(ana, bruno);
    }

    @Test
    void shouldShareTheGoalAndSplitTheMonthlyAmount() throws Exception {
        MvcTestResult created = post("/api/v1/travel-goals", SHARED_TRIP, ana);
        assertThat(created).hasStatus(201);
        assertThat(created).bodyJson().extractingPath("$.shared").isEqualTo(true);
        assertThat(created).bodyJson().extractingPath("$.mine").isEqualTo(true);
        assertThat(created).bodyJson().extractingPath("$.partnerName").isEqualTo("Bruno");
        assertThat(created).bodyJson().extractingPath("$.monthlyAmount").isEqualTo(600.0);
        assertThat(created).bodyJson().extractingPath("$.myMonthlyAmount").isEqualTo(300.0);
        String id = read(created, "$.id");

        // Bruno vê a meta da Ana, com a parte dele, e guarda a parte deste mês.
        MvcTestResult brunoList = get("/api/v1/travel-goals", bruno);
        assertThat(brunoList).bodyJson().extractingPath("$.content.length()").isEqualTo(1);
        assertThat(brunoList).bodyJson().extractingPath("$.content[0].mine").isEqualTo(false);
        assertThat(brunoList).bodyJson().extractingPath("$.content[0].partnerName").isEqualTo("Ana");
        assertThat(brunoList).bodyJson().extractingPath("$.content[0].myMonthlyAmount").isEqualTo(300.0);
        assertThat(post(deposits(id), deposit("300.00"), bruno)).hasStatus(201)
                .bodyJson().extractingPath("$.mine").isEqualTo(true);

        MvcTestResult anaView = get("/api/v1/travel-goals/" + id, ana);
        assertThat(anaView).bodyJson().extractingPath("$.saved").isEqualTo(300.0);
        assertThat(anaView).bodyJson().extractingPath("$.savedThisMonth").isEqualTo(300.0);
        assertThat(anaView).bodyJson().extractingPath("$.savedByMe").isEqualTo(0.0);
        assertThat(get(deposits(id), ana)).bodyJson().extractingPath("$.content[0].mine").isEqualTo(false);
        assertThat(get("/api/v1/travel-goals/" + id, bruno)).bodyJson().extractingPath("$.savedByMeThisMonth")
                .isEqualTo(300.0);

        // No planejamento de cada um, entra só a metade.
        MvcTestResult plan = get("/api/v1/planning?months=1", bruno);
        assertThat(plan).bodyJson().extractingPath("$.travelGoals[0].shared").isEqualTo(true);
        assertThat(plan).bodyJson().extractingPath("$.travelGoals[0].monthlyAmount").isEqualTo(300.0);
        assertThat(plan).bodyJson().extractingPath("$.months[0].travelSavings").isEqualTo(300.0);
    }

    @Test
    void shouldLetOnlyTheOwnerChangeTheGoalAndEachOneDeleteTheirOwnDeposits() throws Exception {
        String id = read(post("/api/v1/travel-goals", SHARED_TRIP, ana), "$.id");
        String anaDeposit = read(post(deposits(id), deposit("100.00"), ana), "$.id");
        String brunoDeposit = read(post(deposits(id), deposit("200.00"), bruno), "$.id");

        assertThat(put("/api/v1/travel-goals/" + id, SHARED_TRIP.replace("Chile", "Peru"), bruno))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Só quem criou a meta pode alterá-la ou apagá-la.");
        assertThat(delete("/api/v1/travel-goals/" + id, bruno)).hasStatus(403);
        assertThat(delete(deposits(id) + "/" + anaDeposit, bruno)).hasStatus(403);
        assertThat(delete(deposits(id) + "/" + brunoDeposit, ana))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Só quem guardou pode apagar este aporte.");

        assertThat(delete(deposits(id) + "/" + brunoDeposit, bruno)).hasStatus(204);
        assertThat(get("/api/v1/travel-goals/" + id, ana)).bodyJson().extractingPath("$.saved").isEqualTo(100.0);
    }

    @Test
    void shouldHideTheGoalFromWhoeverItIsNotSharedWith() throws Exception {
        String sharedId = read(post("/api/v1/travel-goals", SHARED_TRIP, ana), "$.id");
        String privateId = read(post("/api/v1/travel-goals", SHARED_TRIP.replace("true", "false"), ana), "$.id");

        // O parceiro não vê a meta que não foi dividida.
        assertThat(get("/api/v1/travel-goals/" + privateId, bruno)).hasStatus(404);
        assertThat(post(deposits(privateId), deposit("10.00"), bruno)).hasStatus(404);
        assertThat(get("/api/v1/travel-goals", bruno)).bodyJson().extractingPath("$.content.length()").isEqualTo(1);

        // A terceira pessoa não vê nada, nem a meta dividida.
        assertThat(get("/api/v1/travel-goals/" + sharedId, carla)).hasStatus(404);
        assertThat(get(deposits(sharedId), carla)).hasStatus(404);
        assertThat(post(deposits(sharedId), deposit("10.00"), carla)).hasStatus(404);
        assertThat(put("/api/v1/travel-goals/" + sharedId, SHARED_TRIP, carla)).hasStatus(404);
        assertThat(get("/api/v1/travel-goals", carla)).bodyJson().extractingPath("$.content.length()").isEqualTo(0);
    }

    @Test
    void shouldRequireALinkToShare() {
        assertThat(post("/api/v1/travel-goals", SHARED_TRIP, carla))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("Para dividir a meta, vincule-se a alguém em Planejar › Casal.");
    }

    @Test
    void shouldStopSharingWhenTheCoupleIsUndoneAndNeverPassToANewPartner() throws Exception {
        String id = read(post("/api/v1/travel-goals", SHARED_TRIP, ana), "$.id");
        post(deposits(id), deposit("300.00"), bruno);

        assertThat(delete("/api/v1/couple", bruno)).hasStatus(204);

        assertThat(get("/api/v1/travel-goals/" + id, bruno)).hasStatus(404);
        assertThat(get("/api/v1/travel-goals", bruno)).bodyJson().extractingPath("$.content.length()").isEqualTo(0);
        MvcTestResult anaView = get("/api/v1/travel-goals/" + id, ana);
        assertThat(anaView).bodyJson().extractingPath("$.shared").isEqualTo(false);
        assertThat(anaView).bodyJson().extractingPath("$.partnerName").isNull();
        assertThat(anaView).bodyJson().extractingPath("$.myMonthlyAmount").isEqualTo(600.0);
        // O aporte do Bruno continua na meta: desfazer o casal não apaga o que foi guardado.
        assertThat(anaView).bodyJson().extractingPath("$.saved").isEqualTo(300.0);

        // A parceira nova da Ana não herda a meta dividida com o Bruno.
        link(ana, carla);
        assertThat(get("/api/v1/travel-goals/" + id, carla)).hasStatus(404);
        assertThat(get("/api/v1/travel-goals/" + id, ana)).bodyJson().extractingPath("$.shared").isEqualTo(false);
    }

    @Test
    void shouldRemoveTheDepositsOfWhoeverDeletesTheAccount() throws Exception {
        String id = read(post("/api/v1/travel-goals", SHARED_TRIP, ana), "$.id");
        post(deposits(id), deposit("100.00"), ana);
        post(deposits(id), deposit("300.00"), bruno);

        jdbc.update("delete from users where id = ?", userId("Bruno"));

        MvcTestResult anaView = get("/api/v1/travel-goals/" + id, ana);
        assertThat(anaView).bodyJson().extractingPath("$.saved").isEqualTo(100.0);
        assertThat(anaView).bodyJson().extractingPath("$.shared").isEqualTo(false);
        assertThat(jdbc.queryForObject("select shared_with from travel_goals where id = ?", UUID.class,
                UUID.fromString(id))).isNull();
    }

    @Test
    void shouldExportOnlyTheDepositsEachOneMade() throws Exception {
        String id = read(post("/api/v1/travel-goals", SHARED_TRIP, ana), "$.id");
        post(deposits(id), deposit("100.00"), ana);
        post(deposits(id), deposit("300.00"), bruno);

        List<List<String>> anaDeposits = csv(userId("Ana"), "aportes.csv");
        List<List<String>> brunoDeposits = csv(userId("Bruno"), "aportes.csv");

        assertThat(anaDeposits).extracting(row -> row.get(2)).containsExactly("100,00");
        // O Bruno leva o aporte que fez na meta da Ana, com o nome da meta; a meta em si é da Ana.
        assertThat(brunoDeposits).extracting(row -> row.get(0) + ";" + row.get(2)).containsExactly("Chile;300,00");
        assertThat(csv(userId("Bruno"), "metas-de-viagem.csv")).isEmpty();
        assertThat(csv(userId("Ana"), "metas-de-viagem.csv")).extracting(row -> row.get(3)).containsExactly("sim");

        // Depois de desfazer o casal e renomear a meta, o ex-parceiro não vê o nome novo da meta da Ana.
        assertThat(delete("/api/v1/couple", ana)).hasStatus(204);
        assertThat(put("/api/v1/travel-goals/" + id, SHARED_TRIP.replace("Chile", "Segredo").replace("true", "false"),
                ana)).hasStatusOk();
        assertThat(csv(userId("Bruno"), "aportes.csv"))
                .extracting(row -> row.get(0) + ";" + row.get(2))
                .containsExactly("Meta compartilhada anterior;300,00");
    }

    private List<List<String>> csv(UUID userId, String name) {
        return exporter.export(userId).stream()
                .filter(file -> file.name().equals(name))
                .findFirst()
                .map(CsvFile::rows)
                .orElseThrow();
    }

    private void link(String inviter, String invited) throws Exception {
        String code = read(post("/api/v1/couple/invite", "", inviter), "$.code");
        assertThat(post("/api/v1/couple/join", "{\"code\":\"%s\"}".formatted(code), invited)).hasStatusOk();
    }

    private static String deposits(String goalId) {
        return "/api/v1/travel-goals/" + goalId + "/deposits";
    }

    private static String deposit(String amount) {
        return "{\"amount\":%s,\"depositDate\":\"%s\"}".formatted(amount, TODAY);
    }

    private MvcTestResult get(String uri, String authorization) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult post(String uri, String json, String authorization) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization);
        if (!json.isEmpty()) {
            request.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return request.exchange();
    }

    private MvcTestResult put(String uri, String json, String authorization) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult delete(String uri, String authorization) {
        return mvc.delete().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private String register(String name) throws Exception {
        MvcTestResult result = mvc.post().uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"%s\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(name, email(name), PASSWORD))
                .exchange();
        return "Bearer " + read(result, "$.accessToken");
    }

    private UUID userId(String name) {
        return jdbc.queryForObject("select id from users where email = ?", UUID.class, email(name));
    }

    private String email(String name) {
        return name.toLowerCase() + "-" + run + "@teste.com";
    }
}
