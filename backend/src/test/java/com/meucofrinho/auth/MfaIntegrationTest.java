package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.time.Instant;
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

import com.jayway.jsonpath.JsonPath;
import com.meucofrinho.Simultaneous;
import com.meucofrinho.TestcontainersConfiguration;

/** Verificação em duas etapas de ponta a ponta: ativação, login com código, recuperação e desativação. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class MfaIntegrationTest {

    private static final String PASSWORD = "senha-forte-123";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String email;
    private String authorization;
    /** Refresh token da sessão aberta no cadastro: a mesma do access token acima. */
    private String refreshToken;
    /** Segredo Base32 do último setup do teste. */
    private String setupSecret;

    @BeforeEach
    void registerUser() throws Exception {
        email = "mfa-" + UUID.randomUUID() + "@teste.com";
        MvcTestResult registration = post("/api/v1/auth/register",
                "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD), null);
        authorization = "Bearer " + read(registration, "$.accessToken");
        refreshToken = read(registration, "$.refreshToken");
    }

    /** Sem a senha, quem roubou um access token não liga o MFA com o app dele (D-173). */
    @Test
    void shouldRequirePasswordForSetup() {
        assertThat(post("/api/v1/account/mfa/setup", "", authorization)).hasStatus(400);
        assertThat(setup("senha-errada-123"))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Senha incorreta.");
        assertThat(mvc.get().uri("/api/v1/account/mfa").header(HttpHeaders.AUTHORIZATION, authorization))
                .bodyJson().isLenientlyEqualTo("{\"enabled\":false}");
    }

    /** Ligar o MFA derruba as outras sessões, e o aparelho que ligou continua logado (D-174). */
    @Test
    void shouldEndOtherSessionsWhenEnabling() throws Exception {
        String otherDevice = read(login(null), "$.refreshToken");

        enableMfa();

        assertThat(refresh(otherDevice)).hasStatus(401);
        assertThat(refresh(refreshToken)).hasStatusOk();
    }

    @Test
    void shouldEndOtherSessionsWhenDisabling() throws Exception {
        byte[] secret = enableMfa();
        String otherDevice = read(login(codeAt(secret, 1)), "$.refreshToken");

        assertThat(disable(PASSWORD)).hasStatus(204);

        assertThat(refresh(otherDevice)).hasStatus(401);
        assertThat(refresh(refreshToken)).hasStatusOk();
    }

    @Test
    void shouldStartDisabled() {
        assertThat(mvc.get().uri("/api/v1/account/mfa").header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"enabled\":false,\"recoveryCodesLeft\":0}");
    }

    @Test
    void shouldReturnSecretAndOtpauthUriOnSetup() throws Exception {
        MvcTestResult setup = setup(PASSWORD);

        assertThat(setup).hasStatusOk();
        String secret = read(setup, "$.secret");
        assertThat(secret).matches("[A-Z2-7]{32}");
        assertThat((String) read(setup, "$.otpauthUri"))
                .startsWith("otpauth://totp/Cabe%20no%20Cart%C3%A3o:" + email.replace("@", "%40"))
                .contains("secret=" + secret, "issuer=Cabe%20no%20Cart%C3%A3o");
    }

    /** Vazou o banco? O segredo está cifrado: nem o texto Base32 nem os bytes aparecem na tabela. */
    @Test
    void shouldStoreSecretEncrypted() throws Exception {
        String secret = read(setup(PASSWORD), "$.secret");

        String stored = jdbc.queryForObject(
                "select m.secret_encrypted from mfa_settings m join users u on u.id = m.user_id where u.email = ?",
                String.class, email);
        assertThat(stored).isNotBlank().doesNotContain(secret);
    }

    @Test
    void shouldNotEnableWithWrongCode() throws Exception {
        String secret = read(setup(PASSWORD), "$.secret");

        assertThat(enable(wrongCode(secret))).hasStatus(422);
        assertThat(login(null)).hasStatusOk();
    }

    @Test
    void shouldRequireCodeOnLoginAfterEnabling() throws Exception {
        byte[] secret = enableMfa();

        assertThat(login(null))
                .hasStatus(401)
                .bodyJson().extractingPath("$.type").isEqualTo("urn:meu-cofrinho:problem:mfa-required");
        // A ativação usou o código do passo atual; o do passo seguinte ainda é aceito (tolerância de 30 s).
        assertThat(login(codeAt(secret, 1))).hasStatusOk();
    }

    @Test
    void shouldRejectWrongCodeAndReusedCode() throws Exception {
        byte[] secret = enableMfa();

        assertThat(login(wrongCode(Totp.base32(secret))))
                .hasStatus(401)
                .bodyJson().extractingPath("$.detail").isEqualTo("Código de verificação inválido.");

        String code = codeAt(secret, 1);
        assertThat(login(code)).hasStatusOk();
        // O mesmo código, visto por alguém, não serve uma segunda vez.
        assertThat(login(code)).hasStatus(401);
    }

    @Test
    void shouldAcceptEachRecoveryCodeOnlyOnce() throws Exception {
        MvcTestResult enabled = startAndEnable();
        List<String> recoveryCodes = JsonPath.read(enabled.getResponse().getContentAsString(), "$.recoveryCodes");
        assertThat(recoveryCodes).hasSize(MfaService.RECOVERY_CODE_COUNT).doesNotHaveDuplicates()
                .allMatch(code -> code.matches("[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}"));

        // Aceita em maiúsculas e sem hífen, como a pessoa digitar.
        String typed = recoveryCodes.get(0).toUpperCase().replace("-", "");
        assertThat(login(typed)).hasStatusOk();
        assertThat(login(typed)).hasStatus(401);

        assertThat(mvc.get().uri("/api/v1/account/mfa").header(HttpHeaders.AUTHORIZATION, authorization))
                .bodyJson().isLenientlyEqualTo("{\"enabled\":true,\"recoveryCodesLeft\":9}");
    }

    /** Quem viu o código tenta usá-lo no mesmo instante que a dona: só um entra (D-231). */
    @Test
    void shouldAcceptACodeOnlyOnceEvenAtTheSameTime() throws Exception {
        MvcTestResult enabled = startAndEnable();
        String recoveryCode = read(enabled, "$.recoveryCodes[0]");
        String code = codeAt(decodeBase32(setupSecret), 1);

        assertThat(Simultaneous.statuses(4, i -> login(code))).containsOnlyOnce(200);
        assertThat(login(recoveryCode)).hasStatusOk();

        String otherRecoveryCode = read(enabled, "$.recoveryCodes[1]");
        assertThat(Simultaneous.statuses(4, i -> login(otherRecoveryCode))).containsOnlyOnce(200);
    }

    @Test
    void shouldBlockLoginAfterTooManyWrongCodes() throws Exception {
        byte[] secret = enableMfa();

        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            assertThat(login(wrongCode(Totp.base32(secret)))).hasStatus(401);
        }
        assertThat(login(codeAt(secret, 1))).hasStatus(429);
    }

    @Test
    void shouldNotSetupAgainWhileEnabled() throws Exception {
        enableMfa();

        assertThat(setup(PASSWORD)).hasStatus(409);
    }

    @Test
    void shouldDisableOnlyWithCorrectPassword() throws Exception {
        enableMfa();

        assertThat(disable("senha-errada-123"))
                .hasStatus(403)
                .bodyJson().extractingPath("$.detail").isEqualTo("Senha incorreta.");
        assertThat(login(null)).hasStatus(401);

        assertThat(disable(PASSWORD)).hasStatus(204);
        assertThat(login(null)).hasStatusOk();
    }

    @Test
    void shouldRequireTokenForMfaRoutes() {
        assertThat(mvc.post().uri("/api/v1/account/mfa/setup")).hasStatus(401);
    }

    /** Ativa o MFA e devolve o segredo, como o app autenticador guardaria. */
    private byte[] enableMfa() throws Exception {
        startAndEnable();
        return decodeBase32(setupSecret);
    }

    private MvcTestResult startAndEnable() throws Exception {
        setupSecret = read(setup(PASSWORD), "$.secret");
        MvcTestResult enabled = enable(codeAt(decodeBase32(setupSecret), 0));
        assertThat(enabled).hasStatusOk();
        return enabled;
    }

    private MvcTestResult setup(String password) {
        return post("/api/v1/account/mfa/setup", "{\"password\":\"%s\"}".formatted(password), authorization);
    }

    private MvcTestResult refresh(String token) {
        return post("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(token), null);
    }

    private MvcTestResult enable(String code) {
        return post("/api/v1/account/mfa/enable", "{\"code\":\"%s\"}".formatted(code), authorization);
    }

    private MvcTestResult disable(String password) {
        return mvc.delete().uri("/api/v1/account/mfa")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"%s\"}".formatted(password))
                .exchange();
    }

    private MvcTestResult login(String code) {
        String json = code == null
                ? "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD)
                : "{\"email\":\"%s\",\"password\":\"%s\",\"code\":\"%s\"}".formatted(email, PASSWORD, code);
        return post("/api/v1/auth/login", json, null);
    }

    private MvcTestResult post(String uri, String json, String authorizationHeader) {
        var request = mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json);
        if (authorizationHeader != null) {
            request.header(HttpHeaders.AUTHORIZATION, authorizationHeader);
        }
        return request.exchange();
    }

    /** Código do passo atual + offset (0 = agora, 1 = os próximos 30 s). */
    private static String codeAt(byte[] secret, int stepOffset) {
        return Totp.code(secret, Totp.stepAt(Instant.now()) + stepOffset);
    }

    /** Um código que não é válido em nenhum passo aceito (anterior, atual, seguinte). */
    private static String wrongCode(String base32Secret) {
        byte[] secret = decodeBase32(base32Secret);
        long step = Totp.stepAt(Instant.now());
        List<String> valid = List.of(Totp.code(secret, step - 1), Totp.code(secret, step),
                Totp.code(secret, step + 1), Totp.code(secret, step + 2));
        for (int candidate = 0; ; candidate++) {
            String code = "%06d".formatted(candidate);
            if (!valid.contains(code)) {
                return code;
            }
        }
    }

    /** O app autenticador faz isto ao ler o QR code: Base32 de volta para bytes. */
    private static byte[] decodeBase32(String base32) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        int buffer = 0;
        int bits = 0;
        for (char c : base32.toCharArray()) {
            buffer = (buffer << 5) | alphabet.indexOf(c);
            bits += 5;
            if (bits >= 8) {
                bytes.write((buffer >> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return bytes.toByteArray();
    }

    private static <T> T read(MvcTestResult result, String jsonPath) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), jsonPath);
    }
}
