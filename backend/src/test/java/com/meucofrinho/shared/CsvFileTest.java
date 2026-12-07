package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

/** Formato das planilhas da cópia dos dados (D-183). */
class CsvFileTest {

    @Test
    void shouldWriteBomSemicolonsAndWindowsLineEnds() {
        byte[] bytes = new CsvFile("x.csv", List.of("nome", "valor"), List.of(List.of("Ana", "10,50"))).toBytes();

        assertThat(Arrays.copyOf(bytes, 3)).containsExactly(0xEF, 0xBB, 0xBF);
        assertThat(new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8))
                .isEqualTo("nome;valor\r\nAna;10,50\r\n");
    }

    @Test
    void shouldQuoteOnlyWhenNeeded() {
        String csv = text(new CsvFile("x.csv", List.of("a", "b", "c", "d"),
                List.of(List.of("simples", "com;ponto e vírgula", "com \"aspas\"", "duas\nlinhas"))));

        assertThat(csv).endsWith("simples;\"com;ponto e vírgula\";\"com \"\"aspas\"\"\";\"duas\nlinhas\"\r\n");
    }

    /** Injeção de CSV: o Excel executaria =, +, - e @ no começo da célula como fórmula. */
    @Test
    void shouldNeutralizeFormulas() {
        assertThat(CsvFile.text("=1+1")).isEqualTo("'=1+1");
        assertThat(CsvFile.text("+55 11")).isEqualTo("'+55 11");
        assertThat(CsvFile.text("-10")).isEqualTo("'-10");
        assertThat(CsvFile.text("@soma")).isEqualTo("'@soma");
        assertThat(CsvFile.text("Mercado")).isEqualTo("Mercado");
        assertThat(CsvFile.text(null)).isEmpty();
    }

    @Test
    void shouldFormatValuesLikeBrazilianSpreadsheets() {
        assertThat(CsvFile.money(new BigDecimal("1234.5"))).isEqualTo("1234,50");
        assertThat(CsvFile.date(LocalDate.of(2026, 12, 7))).isEqualTo("07/12/2026");
        assertThat(CsvFile.month(YearMonth.of(2027, 1))).isEqualTo("01/2027");
        // 15h UTC são 12h em Brasília.
        assertThat(CsvFile.dateTime(Instant.parse("2026-12-07T15:00:00Z"))).isEqualTo("07/12/2026 12:00");
        assertThat(CsvFile.money(null)).isEmpty();
        assertThat(CsvFile.yesNo(true)).isEqualTo("sim");
    }

    @Test
    void shouldWriteEmptyCellForNull() {
        String csv = text(new CsvFile("x.csv", List.of("a", "b"), List.of(Arrays.asList("x", null))));

        assertThat(csv).endsWith("x;\r\n");
    }

    private static String text(CsvFile file) {
        byte[] bytes = file.toBytes();
        return new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
    }
}
