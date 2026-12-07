package com.meucofrinho.shared;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Uma planilha da cópia dos dados (D-183), no formato que o Excel e o Google Planilhas em português abrem
 * direto: separador ";", vírgula nos decimais, datas dd/mm/aaaa e UTF-8 com BOM (sem ele, o Excel
 * estraga os acentos).
 */
public record CsvFile(String name, List<String> header, List<List<String>> rows) {

    private static final String SEPARATOR = ";";
    private static final String LINE_END = "\r\n";
    private static final byte[] UTF8_BOM = { (byte) 0xEF, (byte) 0xBB, (byte) 0xBF };
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MM/yyyy");

    public CsvFile {
        header = List.copyOf(header);
        rows = rows.stream().map(row -> row.stream().map(value -> value == null ? "" : value).toList()).toList();
    }

    public byte[] toBytes() {
        StringBuilder text = new StringBuilder();
        appendLine(text, header);
        rows.forEach(row -> appendLine(text, row));

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes(UTF8_BOM);
        out.writeBytes(text.toString().getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }

    /**
     * Texto digitado pela pessoa. Começando com = + - @, o Excel trataria como fórmula (injeção de CSV):
     * o apóstrofo na frente faz ele mostrar o texto como está.
     */
    public static String text(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        return "=+-@\t\r".indexOf(value.charAt(0)) >= 0 ? "'" + value : value;
    }

    public static String money(BigDecimal value) {
        return value == null ? "" : MoneyUtils.normalize(value).toPlainString().replace('.', ',');
    }

    public static String date(LocalDate value) {
        return value == null ? "" : value.format(DATE);
    }

    public static String dateTime(Instant value) {
        return value == null ? "" : value.atZone(TimeConfig.ZONE).format(DATE_TIME);
    }

    public static String month(YearMonth value) {
        return value == null ? "" : value.format(MONTH);
    }

    public static String number(Integer value) {
        return value == null ? "" : value.toString();
    }

    public static String yesNo(boolean value) {
        return value ? "sim" : "não";
    }

    private static void appendLine(StringBuilder text, List<String> values) {
        for (int i = 0; i < values.size(); i++) {
            if (i > 0) {
                text.append(SEPARATOR);
            }
            text.append(quote(values.get(i)));
        }
        text.append(LINE_END);
    }

    /** Aspas só quando precisa (RFC 4180): separador, aspas ou quebra de linha no valor. */
    private static String quote(String value) {
        boolean needsQuotes = value.contains(SEPARATOR) || value.contains("\"")
                || value.contains("\n") || value.contains("\r");
        return needsQuotes ? "\"" + value.replace("\"", "\"\"") + "\"" : value;
    }
}
