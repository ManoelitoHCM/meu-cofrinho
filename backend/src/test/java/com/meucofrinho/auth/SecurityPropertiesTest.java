package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.Test;

/** Configuração insegura derruba a subida da API, em vez de passar despercebida em produção. */
class SecurityPropertiesTest {

    @Test
    void shouldRejectShortJwtSecret() {
        String shortKey = Base64.getEncoder().encodeToString("curta-demais".getBytes(StandardCharsets.UTF_8));

        assertThatIllegalArgumentException()
                .isThrownBy(() -> new JwtProperties(shortKey, "meu-cofrinho", Duration.ofMinutes(15), Duration.ofDays(30)))
                .withMessageContaining("32 bytes");
    }

    @Test
    void shouldRejectWildcardCorsOrigin() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new CorsProperties(List.of("https://meu-cofrinho-app.web.app", "*")));
    }

    @Test
    void shouldRejectMfaKeyWithWrongSize() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new MfaProperties(randomKey(16), "Meu Cofrinho"));
    }

    @Test
    void shouldEncryptMfaSecretWithRandomIvAndDecryptBack() {
        MfaSecretEncryptor encryptor = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Meu Cofrinho"));
        byte[] secret = "segredo-de-20-bytes!".getBytes(StandardCharsets.US_ASCII);

        String first = encryptor.encrypt(secret);
        String second = encryptor.encrypt(secret);

        // IV aleatório: o mesmo segredo cifrado duas vezes dá resultados diferentes.
        assertThat(first).isNotEqualTo(second);
        assertThat(encryptor.decrypt(first)).isEqualTo(secret);
        assertThat(encryptor.decrypt(second)).isEqualTo(secret);
    }

    /** GCM autentica: qualquer bit alterado no banco faz a decifragem falhar. */
    @Test
    void shouldDetectTamperedCiphertext() {
        MfaSecretEncryptor encryptor = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Meu Cofrinho"));
        byte[] stored = Base64.getDecoder().decode(encryptor.encrypt(new byte[20]));
        stored[stored.length - 1] ^= 1;

        assertThatThrownBy(() -> encryptor.decrypt(Base64.getEncoder().encodeToString(stored)))
                .isInstanceOf(IllegalStateException.class);
    }

    /** Outra chave (ex.: a de desenvolvimento num banco de produção) não decifra. */
    @Test
    void shouldNotDecryptWithAnotherKey() {
        String stored = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Meu Cofrinho")).encrypt(new byte[20]);
        MfaSecretEncryptor other = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Meu Cofrinho"));

        assertThatThrownBy(() -> other.decrypt(stored)).isInstanceOf(IllegalStateException.class);
    }

    private static String randomKey(int bytes) {
        byte[] key = new byte[bytes];
        new SecureRandom().nextBytes(key);
        return Base64.getEncoder().encodeToString(key);
    }
}
