package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Confere a implementação com os vetores de teste oficiais das RFCs. */
class TotpTest {

    /** Segredo dos vetores da RFC 6238 (apêndice B), para HMAC-SHA1. */
    private static final byte[] RFC_SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    /** RFC 6238, apêndice B: horário (segundos desde 1970) e código de 8 dígitos esperado. */
    @ParameterizedTest
    @CsvSource({
            "59, 94287082",
            "1111111109, 07081804",
            "1111111111, 14050471",
            "1234567890, 89005924",
            "2000000000, 69279037",
            "20000000000, 65353130" })
    void shouldMatchRfc6238TestVectors(long epochSeconds, String expected) {
        long step = Totp.stepAt(Instant.ofEpochSecond(epochSeconds));

        assertThat(Totp.code(RFC_SECRET, step, 8)).isEqualTo(expected);
    }

    /** Com 6 dígitos (o que os apps usam), o código são os 6 últimos dos 8 da RFC. */
    @ParameterizedTest
    @CsvSource({ "59, 287082", "1111111109, 081804", "1234567890, 005924" })
    void shouldGenerateSixDigitCodesWithLeadingZeros(long epochSeconds, String expected) {
        assertThat(Totp.code(RFC_SECRET, Totp.stepAt(Instant.ofEpochSecond(epochSeconds)))).isEqualTo(expected);
    }

    /** RFC 4648, seção 10, sem o "=" de preenchimento. */
    @ParameterizedTest
    @CsvSource({
            "f, MY",
            "fo, MZXQ",
            "foo, MZXW6",
            "foob, MZXW6YQ",
            "fooba, MZXW6YTB",
            "foobar, MZXW6YTBOI" })
    void shouldEncodeBase32LikeRfc4648(String input, String expected) {
        assertThat(Totp.base32(input.getBytes(StandardCharsets.US_ASCII))).isEqualTo(expected);
    }
}
