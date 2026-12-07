package com.meucofrinho.couple;

import static com.meucofrinho.TestUsers.read;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.YearMonth;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.TimeConfig;

/**
 * Casal: o primeiro caminho em que uma conta vê um número de outra. Além do fluxo normal, os testes
 * fazem o papel de quem tenta abusar: código reaproveitado, vencido ou chutado, terceira pessoa,
 * ex-parceiro e vínculo de um lado só gravado direto no banco.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CoupleIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";
    private static final YearMonth THIS_MONTH = YearMonth.now(TimeConfig.ZONE);
    private static final String INVALID_CODE = "Código inválido ou vencido. Peça um novo para a outra pessoa.";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String ana;
    private String bruno;
    private String carla;

    @BeforeEach
    void setUp() throws Exception {
        ana = register("Ana");
        bruno = register("Bruno");
        carla = register("Carla");
    }

    @Test
    void shouldLinkWithTheCodeAndShowOnlyWhatEachOneShares() throws Exception {
        expense(ana, "100.00");
        expense(bruno, "250.00");

        MvcTestResult invite = post("/api/v1/couple/invite", "", ana);
        assertThat(invite).hasStatus(201);
        String code = read(invite, "$.code");
        assertThat(code).matches("[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}");
        assertThat(get(ana)).bodyJson().extractingPath("$.inviteExpiresAt").isNotNull();

        // Bruno digita do jeito que quiser: minúsculas e sem traço.
        MvcTestResult joined = join(bruno, code.replace("-", "").toLowerCase());
        assertThat(joined).hasStatusOk();
        assertThat(joined).bodyJson().extractingPath("$.partnerName").isEqualTo("Ana");

        // Ninguém compartilha ao vincular: cada um só vê o próprio total.
        MvcTestResult anaView = get(ana);
        assertThat(anaView).bodyJson().extractingPath("$.linked").isEqualTo(true);
        assertThat(anaView).bodyJson().extractingPath("$.partnerName").isEqualTo("Bruno");
        assertThat(anaView).bodyJson().extractingPath("$.month.myTotal").isEqualTo(100.0);
        assertThat(anaView).bodyJson().extractingPath("$.month.partnerTotal").isNull();
        assertThat(anaView).bodyJson().extractingPath("$.month.coupleTotal").isNull();
        assertThat(anaView).bodyJson().extractingPath("$.inviteExpiresAt").isNull();

        // Ana compartilha: Bruno passa a ver o total dela; ela continua sem ver o dele.
        assertThat(sharing(ana, true)).hasStatusOk();
        assertThat(get(bruno)).bodyJson().extractingPath("$.month.partnerTotal").isEqualTo(100.0);
        assertThat(get(bruno)).bodyJson().extractingPath("$.month.coupleTotal").isEqualTo(350.0);
        assertThat(get(ana)).bodyJson().extractingPath("$.month.partnerTotal").isNull();

        sharing(bruno, true);
        assertThat(get(ana)).bodyJson().extractingPath("$.month.partnerTotal").isEqualTo(250.0);

        // Ana para de compartilhar: vale na hora.
        sharing(ana, false);
        assertThat(get(bruno)).bodyJson().extractingPath("$.month.partnerTotal").isNull();
        assertThat(get(bruno)).bodyJson().extractingPath("$.partnerSharingMonthlyTotal").isEqualTo(false);
    }

    @Test
    void shouldUseTheCodeOnlyOnce() throws Exception {
        String code = read(post("/api/v1/couple/invite", "", ana), "$.code");
        assertThat(join(bruno, code)).hasStatusOk();

        assertThat(join(carla, code))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo(INVALID_CODE);
    }

    @Test
    void shouldRejectOwnExpiredAndWrongCodes() throws Exception {
        String code = read(post("/api/v1/couple/invite", "", ana), "$.code");
        assertThat(join(ana, code)).hasStatus(422);

        assertThat(join(bruno, "2222-2222")).hasStatus(422);
        assertThat(join(bruno, "não é código")).hasStatus(422);

        jdbc.update("update couple_invites set expires_at = now() - interval '1 minute' where user_id = ?",
                userId("Ana"));
        assertThat(join(bruno, code))
                .hasStatus(422)
                .bodyJson().extractingPath("$.detail").isEqualTo(INVALID_CODE);
        assertThat(get(ana)).bodyJson().extractingPath("$.inviteExpiresAt").isNull();
    }

    @Test
    void shouldReplaceTheOldCodeWhenGeneratingANewOne() throws Exception {
        String old = read(post("/api/v1/couple/invite", "", ana), "$.code");
        String current = read(post("/api/v1/couple/invite", "", ana), "$.code");

        assertThat(join(bruno, old)).hasStatus(422);
        assertThat(join(bruno, current)).hasStatusOk();
    }

    @Test
    void shouldCancelTheInvite() throws Exception {
        String code = read(post("/api/v1/couple/invite", "", ana), "$.code");
        assertThat(mvc.delete().uri("/api/v1/couple/invite").header(HttpHeaders.AUTHORIZATION, ana)).hasStatus(204);

        assertThat(join(bruno, code)).hasStatus(422);
    }

    /** Quem tenta adivinhar códigos é bloqueado na 6ª tentativa, mesmo que acerte. */
    @Test
    void shouldBlockAfterTooManyWrongCodes() throws Exception {
        String code = read(post("/api/v1/couple/invite", "", ana), "$.code");
        for (int i = 0; i < JoinAttemptLimiter.MAX_FAILURES; i++) {
            assertThat(join(carla, "2222-222" + (i + 2))).hasStatus(422);
        }

        assertThat(join(carla, code)).hasStatus(429);
        assertThat(get(ana)).bodyJson().extractingPath("$.linked").isEqualTo(false);
    }

    @Test
    void shouldAllowOnlyOnePartner() throws Exception {
        link(ana, bruno);
        String carlasCode = read(post("/api/v1/couple/invite", "", carla), "$.code");

        assertThat(join(ana, carlasCode)).hasStatus(409);
        assertThat(post("/api/v1/couple/invite", "", bruno)).hasStatus(409);
    }

    @Test
    void shouldNotShowAnythingToAThirdPerson() throws Exception {
        link(ana, bruno);
        sharing(ana, true);

        MvcTestResult carlaView = get(carla);
        assertThat(carlaView).bodyJson().extractingPath("$.linked").isEqualTo(false);
        assertThat(carlaView).bodyJson().extractingPath("$.partnerName").isNull();
        assertThat(carlaView).bodyJson().extractingPath("$.month").isNull();
        assertThat(sharing(carla, true)).hasStatus(409);

        // Desfazer, para Carla, não mexe no casal dos outros.
        assertThat(mvc.delete().uri("/api/v1/couple").header(HttpHeaders.AUTHORIZATION, carla)).hasStatus(204);
        assertThat(get(ana)).bodyJson().extractingPath("$.linked").isEqualTo(true);
    }

    @Test
    void shouldEndAccessForBothWhenOneUnlinks() throws Exception {
        link(ana, bruno);
        sharing(bruno, true);
        assertThat(get(ana)).bodyJson().extractingPath("$.month.partnerTotal").isNotNull();

        assertThat(mvc.delete().uri("/api/v1/couple").header(HttpHeaders.AUTHORIZATION, ana)).hasStatus(204);

        assertThat(get(ana)).bodyJson().extractingPath("$.linked").isEqualTo(false);
        assertThat(get(bruno)).bodyJson().extractingPath("$.linked").isEqualTo(false);
        assertThat(get(ana)).bodyJson().extractingPath("$.month").isNull();
        assertThat(mvc.delete().uri("/api/v1/couple").header(HttpHeaders.AUTHORIZATION, ana)).hasStatus(204);

        // Desfeito, cada um pode formar outro casal.
        link(ana, carla);
    }

    @Test
    void shouldUnlinkWhenThePartnerDeletesTheAccount() throws Exception {
        link(ana, bruno);

        assertThat(mvc.delete().uri("/api/v1/account")
                .header(HttpHeaders.AUTHORIZATION, bruno)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"%s\"}".formatted(PASSWORD))).hasStatus(204);

        assertThat(get(ana)).bodyJson().extractingPath("$.linked").isEqualTo(false);
        assertThat(jdbc.queryForObject("select count(*) from couple_links where user_id = ? or partner_id = ?",
                Long.class, userId("Ana"), userId("Ana"))).isZero();
    }

    /** Mesmo um bug no código não grava vínculo de um lado só: o banco recusa no fim da transação. */
    @Test
    void shouldRefuseAOneSidedLinkInTheDatabase() {
        assertThatThrownBy(() -> jdbc.update("""
                insert into couple_links (user_id, partner_id, share_monthly_total, created_at, updated_at)
                values (?, ?, true, now(), now())""", userId("Carla"), userId("Ana")))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private void link(String inviter, String invited) throws Exception {
        String code = read(post("/api/v1/couple/invite", "", inviter), "$.code");
        assertThat(join(invited, code)).hasStatusOk();
    }

    private void expense(String authorization, String amount) {
        assertThat(post("/api/v1/fixed-expenses", """
                {"name":"Aluguel","amount":%s,"dueDay":5,"frequency":"MONTHLY","startMonth":"%s"}"""
                .formatted(amount, THIS_MONTH), authorization)).hasStatus(201);
    }

    private MvcTestResult get(String authorization) {
        return mvc.get().uri("/api/v1/couple").header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult join(String authorization, String code) {
        return post("/api/v1/couple/join", "{\"code\":\"%s\"}".formatted(code), authorization);
    }

    private MvcTestResult sharing(String authorization, boolean share) {
        return mvc.put().uri("/api/v1/couple/sharing")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"shareMonthlyTotal\":%s}".formatted(share))
                .exchange();
    }

    private MvcTestResult post(String uri, String json, String authorization) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization);
        if (!json.isEmpty()) {
            request.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return request.exchange();
    }

    /** Cada teste cria pessoas novas; o e-mail leva o nome para achar o id depois. */
    private final String run = UUID.randomUUID().toString();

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
