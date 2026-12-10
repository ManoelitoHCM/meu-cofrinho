package com.meucofrinho.auth;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.TooManyRequestsException;
import com.meucofrinho.shared.UserDataExporter;

/**
 * Cópia dos dados da pessoa (LGPD, art. 18, II e V; D-183): pede a cada módulo as planilhas dele
 * (UserDataExporter) e junta tudo num ZIP. Gerar a cópia lê todas as tabelas da pessoa, por isso
 * são no máximo 5 por hora.
 */
@Service
class DataExportService {

    static final int MAX_EXPORTS = 5;
    static final Duration WINDOW = Duration.ofHours(1);

    private static final Logger log = LoggerFactory.getLogger(DataExportService.class);

    private final List<UserDataExporter> exporters;
    private final FixedWindowCounter counter;
    private final Clock clock;

    DataExportService(List<UserDataExporter> exporters, Clock clock) {
        this.exporters = exporters;
        this.counter = new FixedWindowCounter(WINDOW, clock);
        this.clock = clock;
    }

    record DataExport(String fileName, byte[] zip) {
    }

    /** Uma transação só de leitura: todas as planilhas veem o mesmo momento do banco. */
    @Transactional(readOnly = true)
    DataExport export(UUID userId) {
        if (counter.increment(userId.toString()) > MAX_EXPORTS) {
            throw new TooManyRequestsException("Você já baixou seus dados várias vezes nesta hora. Tente mais tarde.");
        }

        List<CsvFile> files = exporters.stream()
                .flatMap(exporter -> exporter.export(userId).stream())
                .sorted(Comparator.comparing(CsvFile::name))
                .toList();

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            addEntry(zip, "LEIA-ME.txt", readme(files).getBytes(StandardCharsets.UTF_8));
            for (CsvFile file : files) {
                addEntry(zip, file.name(), file.toBytes());
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }

        log.info("Usuário {}: cópia dos dados gerada", userId);
        return new DataExport("cabe-no-cartao-dados-" + LocalDate.now(clock) + ".zip", bytes.toByteArray());
    }

    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.HOURS)
    void removeExpired() {
        counter.removeExpired();
    }

    private static void addEntry(ZipOutputStream zip, String name, byte[] content) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(content);
        zip.closeEntry();
    }

    private String readme(List<CsvFile> files) {
        StringBuilder text = new StringBuilder()
                .append("Cabe no Cartão: cópia dos seus dados\r\n")
                .append("Gerada em ").append(CsvFile.dateTime(clock.instant())).append(" (horário de Brasília).\r\n\r\n")
                .append("Cada arquivo .csv é uma planilha: abra no Excel, no Google Planilhas ou no LibreOffice.\r\n")
                .append("Separador \";\", valores com vírgula decimal e datas no formato dd/mm/aaaa.\r\n\r\n")
                .append("Arquivos:\r\n");
        files.forEach(file -> text.append("- ").append(file.name())
                .append(" (").append(file.rows().size()).append(file.rows().size() == 1 ? " linha" : " linhas")
                .append(")\r\n"));
        return text.append("\r\n")
                .append("A senha não vem na cópia: o app guarda só um resumo dela (hash), que não permite descobri-la.\r\n")
                .append("O segredo da verificação em duas etapas e os códigos de recuperação também ficam de fora.\r\n")
                .toString();
    }
}
