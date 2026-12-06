package com.meucofrinho.auth;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.time.Instant;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Código de uso único baseado em tempo (TOTP, RFC 6238), o mesmo do Google Authenticator,
 * Microsoft Authenticator, Authy etc.: HMAC-SHA1, 6 dígitos, um código novo a cada 30 segundos.
 *
 * O servidor e o app guardam o mesmo segredo. Os dois calculam HMAC(segredo, passo de tempo)
 * e chegam ao mesmo número, sem conversar entre si. Por isso o relógio do celular precisa estar certo.
 */
final class Totp {

    static final int PERIOD_SECONDS = 30;
    static final int DIGITS = 6;

    private static final int[] POWERS_OF_TEN = { 1, 10, 100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000 };
    private static final char[] BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".toCharArray();

    private Totp() {
    }

    /** Passo de tempo: quantos períodos de 30 s se passaram desde 1970. */
    static long stepAt(Instant instant) {
        return instant.getEpochSecond() / PERIOD_SECONDS;
    }

    static String code(byte[] secret, long step) {
        return code(secret, step, DIGITS);
    }

    /** Algoritmo da RFC 4226 (HOTP), seção 5.3, aplicado ao passo de tempo. */
    static String code(byte[] secret, long step, int digits) {
        byte[] hash = hmacSha1(secret, ByteBuffer.allocate(Long.BYTES).putLong(step).array());
        // "Truncamento dinâmico": os 4 bits finais do hash dizem de onde ler 4 bytes.
        int offset = hash[hash.length - 1] & 0x0f;
        int binary = ((hash[offset] & 0x7f) << 24)
                | ((hash[offset + 1] & 0xff) << 16)
                | ((hash[offset + 2] & 0xff) << 8)
                | (hash[offset + 3] & 0xff);
        int otp = binary % POWERS_OF_TEN[digits];
        return String.format("%0" + digits + "d", otp);
    }

    /**
     * Base32 (RFC 4648) sem o "=" final: é como o segredo é digitado ou lido do QR code no app.
     * Cada 5 bits viram uma letra de A a Z ou um dígito de 2 a 7.
     */
    static String base32(byte[] bytes) {
        StringBuilder result = new StringBuilder();
        int buffer = 0;
        int bitsInBuffer = 0;
        for (byte b : bytes) {
            buffer = (buffer << 8) | (b & 0xff);
            bitsInBuffer += 8;
            while (bitsInBuffer >= 5) {
                result.append(BASE32_ALPHABET[(buffer >> (bitsInBuffer - 5)) & 0x1f]);
                bitsInBuffer -= 5;
            }
        }
        if (bitsInBuffer > 0) {
            result.append(BASE32_ALPHABET[(buffer << (5 - bitsInBuffer)) & 0x1f]);
        }
        return result.toString();
    }

    private static byte[] hmacSha1(byte[] key, byte[] message) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            return mac.doFinal(message);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA1 not available", ex);
        }
    }
}
