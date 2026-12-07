package com.meucofrinho.auth;

import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.security.crypto.encrypt.AesGcmBytesEncryptor;
import org.springframework.security.crypto.encrypt.BytesEncryptor;
import org.springframework.security.crypto.keygen.KeyGenerators;
import org.springframework.stereotype.Component;

/**
 * Cifra o segredo TOTP antes de gravar no banco (AES-256-GCM, do Spring Security Crypto).
 *
 * Diferente da senha, o segredo não pode virar hash: o servidor precisa dele de volta para calcular
 * o código. Cifrado, um vazamento do banco (ou de um backup) não entrega os segredos: falta a chave,
 * que fica só na variável de ambiente MFA_ENCRYPTION_KEY.
 *
 * GCM também detecta adulteração: um valor alterado no banco falha ao decifrar, em vez de virar lixo.
 * Cada cifragem usa um IV aleatório de 12 bytes, gravado junto, na frente do texto cifrado.
 *
 * AesGcmBytesEncryptor substitui o AesBytesEncryptor (obsoleto desde a CVE-2026-47842). Com a mesma chave
 * e o mesmo gerador de IV, o formato gravado é idêntico: os segredos já cifrados continuam legíveis.
 */
@Component
class MfaSecretEncryptor {

    private static final int IV_BYTES = 12;

    private final BytesEncryptor encryptor;

    MfaSecretEncryptor(MfaProperties properties) {
        SecretKey key = new SecretKeySpec(Base64.getDecoder().decode(properties.encryptionKey()), "AES");
        this.encryptor = AesGcmBytesEncryptor.withSecretKey(key)
                .ivGenerator(KeyGenerators.secureRandom(IV_BYTES))
                .build();
    }

    String encrypt(byte[] secret) {
        return Base64.getEncoder().encodeToString(encryptor.encrypt(secret));
    }

    byte[] decrypt(String stored) {
        return encryptor.decrypt(Base64.getDecoder().decode(stored));
    }
}
