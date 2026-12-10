package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.encrypt.AesBytesEncryptor;
import org.springframework.security.crypto.keygen.KeyGenerators;

class MfaSecretEncryptorTest {

    /** Chave de teste fixa: 32 bytes, como a MFA_ENCRYPTION_KEY de produção. */
    private static final String KEY = Base64.getEncoder().encodeToString(
            "chave-de-teste-com-32-bytes-ok!!".getBytes(StandardCharsets.US_ASCII));
    private static final byte[] SECRET = "segredo-totp-de-teste".getBytes(StandardCharsets.US_ASCII);

    private final MfaSecretEncryptor encryptor = new MfaSecretEncryptor(new MfaProperties(KEY, "Cabe no Cartão"));

    @Test
    void shouldDecryptWhatItEncrypts() {
        assertThat(encryptor.decrypt(encryptor.encrypt(SECRET))).isEqualTo(SECRET);
    }

    @Test
    void shouldUseARandomIvEachTime() {
        assertThat(encryptor.encrypt(SECRET)).isNotEqualTo(encryptor.encrypt(SECRET));
    }

    @Test
    void shouldRejectATamperedValue() {
        byte[] stored = Base64.getDecoder().decode(encryptor.encrypt(SECRET));
        stored[stored.length - 1] ^= 1;

        assertThatThrownBy(() -> encryptor.decrypt(Base64.getEncoder().encodeToString(stored)))
                .isInstanceOf(RuntimeException.class);
    }

    /**
     * Os segredos já gravados em produção foram cifrados com o AesBytesEncryptor, antes da troca pelo
     * AesGcmBytesEncryptor. Este teste garante que eles continuam legíveis. Quando o Spring remover o
     * AesBytesEncryptor, este teste pode ser apagado.
     */
    @Test
    @SuppressWarnings("deprecation")
    void shouldReadSecretsEncryptedByTheOldEncryptor() {
        SecretKey key = new SecretKeySpec(Base64.getDecoder().decode(KEY), "AES");
        AesBytesEncryptor old = new AesBytesEncryptor(key, KeyGenerators.secureRandom(12),
                AesBytesEncryptor.CipherAlgorithm.GCM);
        String storedByOldVersion = Base64.getEncoder().encodeToString(old.encrypt(SECRET));

        assertThat(encryptor.decrypt(storedByOldVersion)).isEqualTo(SECRET);
    }
}
