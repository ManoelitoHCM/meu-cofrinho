package com.meucofrinho.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;

import org.junit.jupiter.api.Test;

class InviteCodeTest {

    @Test
    void shouldGenerateCodesFromTheAlphabet() {
        SecureRandom random = new SecureRandom();
        for (int i = 0; i < 100; i++) {
            String code = InviteCode.generate(random);
            assertThat(code).hasSize(8).matches("[2-9A-HJ-NP-Z]{8}");
        }
    }

    @Test
    void shouldAcceptTheCodeAsPeopleTypeIt() {
        assertThat(InviteCode.normalize("abcd-efgh")).isEqualTo("ABCDEFGH");
        assertThat(InviteCode.normalize(" ABCD EFGH ")).isEqualTo("ABCDEFGH");
    }

    @Test
    void shouldRejectWhatCannotBeACode() {
        assertThat(InviteCode.normalize("ABCD-EFG")).isNull();
        assertThat(InviteCode.normalize("ABCD-EFGHJ")).isNull();
        // O, I, 0 e 1 ficaram fora do alfabeto: se aparecem, o código foi digitado errado.
        assertThat(InviteCode.normalize("ABCD-EFGO")).isNull();
        assertThat(InviteCode.normalize("ABCD-EFG1")).isNull();
        assertThat(InviteCode.normalize("")).isNull();
    }

    @Test
    void shouldFormatWithADash() {
        assertThat(InviteCode.format("ABCDEFGH")).isEqualTo("ABCD-EFGH");
    }

    @Test
    void shouldHashTheNormalizedCode() {
        assertThat(InviteCode.hash("ABCDEFGH")).hasSize(64).isNotEqualTo("ABCDEFGH");
    }
}
