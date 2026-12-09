package com.meucofrinho;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import jakarta.servlet.http.Cookie;

/**
 * Fase de ataque: cada teste faz o papel de alguém tentando quebrar a API e confere que ela resiste.
 * Os testes de cada recurso já cobrem o acesso a dados de outra pessoa (shouldNotAccessAnotherUsers...).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class SecurityAttacksIntegrationTest {

    private static final String CARD = """
            {"name":"%s","brand":"MASTERCARD","creditLimit":5000.00,"dueDay":10,"closingDaysBeforeDue":7}""";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JwtEncoder realEncoder;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping routes;

    // ---- Rotas abertas ---------------------------------------------------------------------

    /**
     * Percorre todas as rotas da API, inclusive as que ainda vão ser criadas: sem login, só estas respondem.
     * Rota nova que precise ser pública entra aqui e no SecurityConfig, de propósito (D-231).
     */
    @Test
    void shouldRequireLoginOnEveryRouteButThePublicOnes() {
        Set<String> open = new TreeSet<>();
        routes.getHandlerMethods().keySet().forEach(route -> route.getPatternValues().stream()
                .filter(path -> path.startsWith("/api/"))
                .forEach(path -> route.getMethodsCondition().getMethods().forEach(method -> {
                    String uri = path.replaceAll("\\{\\w+}", "00000000-0000-0000-0000-000000000000");
                    MvcTestResult result = mvc.method(HttpMethod.valueOf(method.name())).uri(uri)
                            .contentType(MediaType.APPLICATION_JSON).content("{}").exchange();
                    if (result.getResponse().getStatus() != 401) {
                        open.add(method + " " + path);
                    }
                })));

        assertThat(open).containsExactlyInAnyOrder(
                "POST /api/v1/auth/register",
                "POST /api/v1/auth/login",
                "POST /api/v1/auth/refresh",
                "POST /api/v1/auth/logout",
                "POST /api/v1/auth/password-reset/request",
                "POST /api/v1/auth/password-reset/confirm",
                "GET /api/v1/categories/defaults");
    }

    // ---- Chamadas simultâneas --------------------------------------------------------------

    /**
     * Quem roubou o refresh token o usa no mesmo instante que a dona, para escapar da detecção de reuso.
     * Só uma renovação passa, e as outras contam como reuso: a sessão inteira cai (D-231).
     */
    @Test
    void shouldRenewOnlyOnceWithTheSameRefreshTokenAtTheSameTime() throws Exception {
        String refreshToken = read(register("corrida-" + System.nanoTime() + "@teste.com"), "$.refreshToken");
        String body = "{\"refreshToken\":\"%s\"}".formatted(refreshToken);

        List<Integer> statuses = Simultaneous.statuses(8, i -> postWithoutLogin("/api/v1/auth/refresh", body));

        assertThat(statuses).containsOnlyOnce(200).allMatch(status -> status == 200 || status == 401);
    }

    /** Muitas senhas de uma vez não furam o limite de 5 erros, nem no login nem na confirmação (D-231). */
    @Test
    void shouldCheckAtMostFivePasswordsAtTheSameTime() throws Exception {
        String email = "forca-bruta-" + System.nanoTime() + "@teste.com";
        String authorization = "Bearer " + read(register(email), "$.accessToken");

        assertThat(Simultaneous.statuses(30, i -> postWithoutLogin("/api/v1/auth/login",
                "{\"email\":\"%s\",\"password\":\"chute-errado-%d\"}".formatted(email, i))))
                .filteredOn(status -> status == 401).hasSize(5);
        assertThat(Simultaneous.statuses(30, i -> post("/api/v1/account/mfa/setup",
                "{\"password\":\"chute-errado-%d\"}".formatted(i), authorization)))
                .filteredOn(status -> status == 403).hasSize(5);
    }

    // ---- Tokens forjados -------------------------------------------------------------------

    /** Ataque clássico: token sem assinatura, com "alg": "none" no cabeçalho. */
    @Test
    void shouldRejectUnsignedTokenWithAlgNone() throws Exception {
        String subject = userIdOf(registerAndGetAuthorization(mvc));
        String header = base64Url("{\"alg\":\"none\",\"typ\":\"JWT\"}");
        String payload = base64Url("{\"iss\":\"meu-cofrinho\",\"sub\":\"%s\",\"exp\":%d}"
                .formatted(subject, Instant.now().plusSeconds(600).getEpochSecond()));

        assertThat(getMe("Bearer " + header + "." + payload + ".")).hasStatus(401);
    }

    @Test
    void shouldRejectTokenSignedWithAnotherKey() throws Exception {
        String subject = userIdOf(registerAndGetAuthorization(mvc));
        byte[] attackerKey = new byte[32];
        new SecureRandom().nextBytes(attackerKey);
        JwtEncoder attacker = new NimbusJwtEncoder(new ImmutableSecret<>(new SecretKeySpec(attackerKey, "HmacSHA256")));

        assertThat(getMe("Bearer " + sign(attacker, "meu-cofrinho", subject, Instant.now().plusSeconds(600))))
                .hasStatus(401);
    }

    @Test
    void shouldRejectExpiredToken() throws Exception {
        String subject = userIdOf(registerAndGetAuthorization(mvc));

        assertThat(getMe("Bearer " + sign(realEncoder, "meu-cofrinho", subject, Instant.now().minusSeconds(120))))
                .hasStatus(401);
    }

    @Test
    void shouldRejectTokenFromAnotherIssuer() throws Exception {
        String subject = userIdOf(registerAndGetAuthorization(mvc));

        assertThat(getMe("Bearer " + sign(realEncoder, "outro-sistema", subject, Instant.now().plusSeconds(600))))
                .hasStatus(401);
    }

    /** Troca o "sub" de um token válido pelo de outra pessoa: a assinatura deixa de bater. */
    @Test
    void shouldRejectTamperedToken() throws Exception {
        String victimId = userIdOf(registerAndGetAuthorization(mvc));
        String[] parts = registerAndGetAuthorization(mvc).substring("Bearer ".length()).split("\\.");
        String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8)
                .replaceAll("\"sub\":\"[^\"]+\"", "\"sub\":\"" + victimId + "\"");

        assertThat(getMe("Bearer " + parts[0] + "." + base64Url(payload) + "." + parts[2])).hasStatus(401);
    }

    // ---- Injeção e dados maliciosos --------------------------------------------------------

    /** O texto vira parâmetro da consulta (JPA), nunca parte do SQL: é gravado e devolvido igual. */
    @Test
    void shouldStoreSqlInjectionPayloadAsPlainText() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);
        String payload = "x'); DROP TABLE cards; --";

        assertThat(post("/api/v1/cards", CARD.formatted(payload), authorization)).hasStatus(201);

        assertThat(get("/api/v1/cards", authorization))
                .hasStatusOk()
                .bodyJson().extractingPath("$.content[0].name").isEqualTo(payload);
        assertThat(jdbc.queryForObject("select count(*) from information_schema.tables where table_name = 'cards'",
                Long.class)).isEqualTo(1);
    }

    /** O sort vira nome de coluna: o Spring Data só aceita propriedades que existem na entidade. */
    @Test
    void shouldRejectSqlInjectionInSort() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);

        assertThat(get("/api/v1/cards?sort=name;DROP TABLE cards", authorization)).hasStatus(400);
        assertThat(get("/api/v1/cards?sort=passwordHash", authorization)).hasStatus(400);
    }

    /** HTML é guardado como texto. Quem exibe é o Angular, que escapa tudo na interpolação {{ }}. */
    @Test
    void shouldReturnHtmlPayloadAsJsonText() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);
        String payload = "<img src=x onerror=alert(1)>";

        assertThat(post("/api/v1/cards", CARD.formatted(payload.replace("\"", "\\\"")), authorization))
                .hasStatus(201)
                .hasContentType(MediaType.APPLICATION_JSON)
                .bodyJson().extractingPath("$.name").isEqualTo(payload);
    }

    /** "Mass assignment": mandar userId no corpo não cria o cartão na conta de outra pessoa. */
    @Test
    void shouldIgnoreUserIdSentInBody() throws Exception {
        String attacker = registerAndGetAuthorization(mvc);
        String victim = registerAndGetAuthorization(mvc);
        String json = """
                {"userId":"%s","name":"Plantado","brand":"VISA","creditLimit":100.00,"dueDay":10,"closingDaysBeforeDue":9}"""
                .formatted(userIdOf(victim));

        assertThat(post("/api/v1/cards", json, attacker)).hasStatus(201);

        assertThat(get("/api/v1/cards", victim)).bodyJson().extractingPath("$.totalElements").isEqualTo(0);
        assertThat(get("/api/v1/cards", attacker)).bodyJson().extractingPath("$.totalElements").isEqualTo(1);
    }

    /** Pedir 1 milhão de itens por página não derruba o servidor: o máximo é 100. */
    @Test
    void shouldCapPageSize() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);

        assertThat(get("/api/v1/cards?size=1000000", authorization))
                .hasStatusOk()
                .bodyJson().extractingPath("$.size").isEqualTo(100);
    }

    @Test
    void shouldRejectAPageTooFarWithoutServerError() throws Exception {
        assertThat(get("/api/v1/purchases?page=2147483647&size=100", registerAndGetAuthorization(mvc))).hasStatus(400);
    }

    @Test
    void shouldNotLeakInternalsOnMalformedJson() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);

        MvcTestResult result = post("/api/v1/cards", "{\"name\":", authorization);

        assertThat(result).hasStatus(400);
        assertThat(result.getResponse().getContentAsString())
                .doesNotContain("Exception", "com.meucofrinho", "jackson", "at ");
    }

    // ---- Exposição de informação -----------------------------------------------------------

    @Test
    void shouldNeverReturnPasswordHash() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);

        assertThat(getMe(authorization).getResponse().getContentAsString())
                .doesNotContainIgnoringCase("password").doesNotContain("$2a$", "{bcrypt}");
    }

    /** Só o health fica exposto; env, beans e heapdump entregariam segredos e memória do processo. */
    @Test
    void shouldNotExposeSensitiveActuatorEndpoints() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);

        for (String endpoint : new String[] { "env", "beans", "heapdump", "configprops", "loggers", "mappings" }) {
            assertThat(get("/actuator/" + endpoint, authorization)).as(endpoint).hasStatus(404);
        }
        assertThat(mvc.get().uri("/actuator/health")).hasStatusOk();
    }

    /** Cabeçalhos que o Spring Security põe em toda resposta da API. */
    @Test
    void shouldSendSecurityHeaders() throws Exception {
        MvcTestResult result = getMe(registerAndGetAuthorization(mvc));

        assertThat(result).headers()
                .hasValue("X-Content-Type-Options", "nosniff")
                .hasValue("X-Frame-Options", "DENY");
        assertThat(result.getResponse().getHeader(HttpHeaders.CACHE_CONTROL)).contains("no-store");
    }

    /**
     * CSRF: um site malicioso faz o navegador da vítima chamar a API, e o navegador anexa sozinho os cookies.
     * Aqui não há cookie para anexar (o login não cria nenhum), e um token mandado como cookie não autentica:
     * só vale o header Authorization, que outro site não consegue pôr. Por isso o CSRF do Spring fica desligado.
     */
    @Test
    void shouldNotAuthenticateThroughCookies() throws Exception {
        MvcTestResult login = register("csrf-" + System.nanoTime() + "@teste.com");
        assertThat(login).hasStatus(201).doesNotContainHeader(HttpHeaders.SET_COOKIE);

        String accessToken = read(login, "$.accessToken");
        assertThat(mvc.post().uri("/api/v1/cards")
                .cookie(new Cookie("access_token", accessToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content(CARD.formatted("CSRF")))
                .hasStatus(401);
    }

    @Test
    void shouldRejectOversizedRefreshTokens() {
        String oversized = "{\"refreshToken\":\"%s\"}".formatted("a".repeat(101));

        assertThat(mvc.post().uri("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(oversized))
                .hasStatus(400);
        assertThat(mvc.post().uri("/api/v1/auth/logout").contentType(MediaType.APPLICATION_JSON).content(oversized))
                .hasStatus(400);
    }

    @Test
    void shouldRejectPasswordsLongerThan72BytesOnVerificationEndpoints() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);
        String over72 = "ç".repeat(40);

        assertThat(mvc.post().uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"teste@teste.com\",\"password\":\"%s\"}".formatted(over72)))
                .hasStatus(400);
        assertThat(mvc.put().uri("/api/v1/account/email")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"outro@teste.com\",\"password\":\"%s\"}".formatted(over72)))
                .hasStatus(400);
        assertThat(mvc.put().uri("/api/v1/account/password")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"%s\",\"newPassword\":\"senha-forte-123\"}".formatted(over72)))
                .hasStatus(400);
        assertThat(post("/api/v1/account/mfa/setup", "{\"password\":\"%s\"}".formatted(over72), authorization))
                .hasStatus(400);
        assertThat(mvc.delete().uri("/api/v1/account")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"%s\"}".formatted(over72)))
                .hasStatus(400);
    }

    @Test
    void shouldRejectExtremeDatesWithoutServerError() throws Exception {
        String authorization = registerAndGetAuthorization(mvc);
        String cardId = read(post("/api/v1/cards", CARD.formatted("Nubank"), authorization), "$.id");

        assertThat(get("/api/v1/reports/monthly?month=-999999-01", authorization)).hasStatus(422);
        assertThat(get("/api/v1/cards/" + cardId + "/invoices/-999999-01", authorization)).hasStatus(422);
        assertThat(get("/api/v1/cards/" + cardId + "/invoices/9999-01", authorization)).hasStatus(422);
        assertThat(post("/api/v1/travel-goals",
                "{\"name\":\"Marte\",\"targetAmount\":1000.00,\"travelDate\":\"9999-12-31\"}", authorization))
                .hasStatus(422);
        assertThat(post("/api/v1/purchases",
                "{\"cardId\":\"%s\",\"description\":\"Antiga\",\"totalAmount\":100.00,\"installmentCount\":1,\"purchaseDate\":\"1800-01-01\"}"
                        .formatted(cardId),
                authorization))
                .hasStatus(422);
    }

    private String userIdOf(String authorization) throws Exception {
        return read(getMe(authorization), "$.id");
    }

    private static String sign(JwtEncoder encoder, String issuer, String subject, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject(subject)
                .issuedAt(expiresAt.minus(Duration.ofMinutes(15)))
                .expiresAt(expiresAt)
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private static String base64Url(String json) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(json.getBytes(StandardCharsets.UTF_8));
    }

    private MvcTestResult register(String email) {
        return postWithoutLogin("/api/v1/auth/register",
                "{\"name\":\"Teste\",\"email\":\"%s\",\"password\":\"senha-forte-123\"}".formatted(email));
    }

    private MvcTestResult postWithoutLogin(String uri, String json) {
        return mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult getMe(String authorization) {
        return get("/api/v1/users/me", authorization);
    }

    private MvcTestResult get(String uri, String authorization) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization).exchange();
    }

    private MvcTestResult post(String uri, String json, String authorization) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }
}
