package com.meucofrinho.couple;

import java.security.SecureRandom;
import java.util.Locale;

import com.meucofrinho.shared.Hashes;

/**
 * Código de convite: 8 símbolos de um alfabeto de 32, sem os que se confundem (0 e O, 1 e I).
 * São 32^8, cerca de 1 trilhão de códigos, válidos por 24 horas e com limite de tentativas (D-167).
 */
final class InviteCode {

    static final String ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    static final int LENGTH = 8;

    private InviteCode() {
    }

    static String generate(SecureRandom random) {
        StringBuilder code = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            code.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }

    /**
     * O que a pessoa digitou ("abcd-efgh", "ABCD EFGH") → o código em maiúsculas, sem traço.
     * Devolve null se não tiver o formato de um código.
     */
    static String normalize(String input) {
        String code = input.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        boolean valid = code.length() == LENGTH && code.chars().allMatch(c -> ALPHABET.indexOf(c) >= 0);
        return valid ? code : null;
    }

    /** "ABCDEFGH" → "ABCD-EFGH", mais fácil de ler e ditar. */
    static String format(String code) {
        return code.substring(0, LENGTH / 2) + "-" + code.substring(LENGTH / 2);
    }

    static String hash(String code) {
        return Hashes.sha256Hex(code);
    }
}
