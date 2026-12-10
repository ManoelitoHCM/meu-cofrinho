package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Properties;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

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
                .isThrownBy(() -> new MfaProperties(randomKey(16), "Cabe no Cartão"));
    }

    @Test
    void shouldEncryptMfaSecretWithRandomIvAndDecryptBack() {
        MfaSecretEncryptor encryptor = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Cabe no Cartão"));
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
        MfaSecretEncryptor encryptor = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Cabe no Cartão"));
        byte[] stored = Base64.getDecoder().decode(encryptor.encrypt(new byte[20]));
        stored[stored.length - 1] ^= 1;

        assertThatThrownBy(() -> encryptor.decrypt(Base64.getEncoder().encodeToString(stored)))
                .isInstanceOf(IllegalStateException.class);
    }

    /** Outra chave (ex.: a de desenvolvimento num banco de produção) não decifra. */
    @Test
    void shouldNotDecryptWithAnotherKey() {
        String stored = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Cabe no Cartão")).encrypt(new byte[20]);
        MfaSecretEncryptor other = new MfaSecretEncryptor(new MfaProperties(randomKey(32), "Cabe no Cartão"));

        assertThatThrownBy(() -> other.decrypt(stored)).isInstanceOf(IllegalStateException.class);
    }

    /** Chave do repositório fora do perfil dev: quem tem o código forjaria tokens. A API não sobe (D-176). */
    @Test
    void shouldRefuseDevKeysOutsideDevProfile() {
        MockEnvironment prod = new MockEnvironment();
        prod.setActiveProfiles("prod");

        assertThatThrownBy(() -> new DevKeysGuard(prod, jwt(DEV_JWT_SECRET), mfa(randomKey(32))))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("chaves de desenvolvimento");
        assertThatThrownBy(() -> new DevKeysGuard(prod, jwt(randomKey(32)), mfa(DEV_MFA_KEY)))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void shouldAcceptDevKeysInDevProfileAndOwnKeysAnywhere() {
        MockEnvironment dev = new MockEnvironment();
        dev.setActiveProfiles("dev");
        // Sem perfil ativo vale o padrão do application.yml (dev): é assim que os testes e o mvn spring-boot:run sobem.
        MockEnvironment byDefault = new MockEnvironment().withProperty("spring.profiles.default", "dev");
        MockEnvironment prod = new MockEnvironment();
        prod.setActiveProfiles("prod");

        assertThatNoException().isThrownBy(() -> new DevKeysGuard(dev, jwt(DEV_JWT_SECRET), mfa(DEV_MFA_KEY)));
        assertThatNoException().isThrownBy(() -> new DevKeysGuard(byDefault, jwt(DEV_JWT_SECRET), mfa(DEV_MFA_KEY)));
        assertThatNoException().isThrownBy(() -> new DevKeysGuard(prod, jwt(randomKey(32)), mfa(randomKey(32))));
    }

    /** A lista do DevKeysGuard tem de acompanhar o application-dev.yml. */
    @Test
    void shouldKnowTheKeysOfTheDevProfile() {
        assertThat(DevKeysGuard.DEV_KEYS).containsExactlyInAnyOrder(DEV_JWT_SECRET, DEV_MFA_KEY);
    }

    private static final Properties DEV_YAML = devYaml();
    private static final String DEV_JWT_SECRET = DEV_YAML.getProperty("app.security.jwt.secret");
    private static final String DEV_MFA_KEY = DEV_YAML.getProperty("app.security.mfa.encryption-key");

    private static Properties devYaml() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application-dev.yml"));
        return yaml.getObject();
    }

    private static JwtProperties jwt(String secret) {
        return new JwtProperties(secret, "meu-cofrinho", Duration.ofMinutes(15), Duration.ofDays(30));
    }

    private static MfaProperties mfa(String key) {
        return new MfaProperties(key, "Cabe no Cartão");
    }

    private static String randomKey(int bytes) {
        byte[] key = new byte[bytes];
        new SecureRandom().nextBytes(key);
        return Base64.getEncoder().encodeToString(key);
    }
}
