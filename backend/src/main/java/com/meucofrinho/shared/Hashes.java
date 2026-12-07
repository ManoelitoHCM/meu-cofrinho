package com.meucofrinho.shared;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * SHA-256 em hexadecimal, para guardar tokens e códigos aleatórios sem guardar o valor em si.
 * Basta SHA-256 (e não bcrypt) porque o valor original é longo e aleatório: não dá para adivinhar.
 * Senha de gente é outra história: essa vai com bcrypt (ver SecurityConfig).
 */
public final class Hashes {

    private Hashes() {
    }

    public static String sha256Hex(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 not available", ex);
        }
    }
}
