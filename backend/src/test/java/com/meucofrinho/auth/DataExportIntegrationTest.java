package com.meucofrinho.auth;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.meucofrinho.TestcontainersConfiguration;
import com.meucofrinho.shared.TimeConfig;

/** Cópia dos dados da pessoa, em planilhas dentro de um ZIP (D-183). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DataExportIntegrationTest {

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    @BeforeEach
    void registerUser() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldExportEveryModuleAsSpreadsheets() throws Exception {
        String cardId = read(post("/api/v1/cards",
                "{\"name\":\"Nubank\",\"brand\":\"MASTERCARD\",\"creditLimit\":5000.00,\"dueDay\":10,\"closingDaysBeforeDue\":7}"),
                "$.id");
        String categoryId = read(post("/api/v1/categories", "{\"name\":\"Casa\"}"), "$.id");
        // Começa com "=": no Excel viraria fórmula (injeção de CSV).
        assertThat(post("/api/v1/purchases", """
                {"cardId":"%s","categoryId":"%s","description":"=HYPERLINK(\\"x\\"); sofá","totalAmount":3000.00,
                 "installmentCount":3,"purchaseDate":"2026-12-10"}""".formatted(cardId, categoryId))).hasStatus(201);
        assertThat(post("/api/v1/fixed-expenses", """
                {"name":"Streaming","amount":40.00,"dueDay":5,"frequency":"MONTHLY","startMonth":"2027-01",
                 "cardId":"%s"}""".formatted(cardId))).hasStatus(201);
        assertThat(post("/api/v1/incomes",
                "{\"name\":\"Salário\",\"amount\":5000.00,\"frequency\":\"MONTHLY\",\"startMonth\":\"2027-01\"}"))
                .hasStatus(201);
        String goalId = read(post("/api/v1/travel-goals",
                "{\"name\":\"Chile\",\"targetAmount\":8000.00,\"travelDate\":\"2099-07-15\"}"), "$.id");
        assertThat(post("/api/v1/travel-goals/" + goalId + "/deposits",
                "{\"amount\":500.00,\"depositDate\":\"2026-01-05\"}")).hasStatus(201);

        assertThat(mvc.put().uri("/api/v1/planning/opening-balance").header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content("{\"amount\":-150.75}")).hasStatusOk();

        MvcTestResult result = export(authorization);

        assertThat(result).hasStatusOk()
                .hasContentType("application/zip")
                .headers().hasValue(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"cabe-no-cartao-dados-" + LocalDate.now(TimeConfig.ZONE) + ".zip\"");
        Map<String, String> files = unzip(result.getResponse().getContentAsByteArray());
        assertThat(files).containsOnlyKeys("LEIA-ME.txt", "aportes.csv", "cartoes.csv", "casal.csv",
                "categorias.csv", "compras.csv", "contas-fixas.csv", "meta-de-guardar.csv", "metas-de-viagem.csv",
                "parcelas.csv", "perfil.csv", "rendas.csv", "saldo-inicial.csv", "seguranca.csv");

        // BOM no começo (o Excel precisa dele para os acentos), ";" entre as colunas e vírgula decimal.
        assertThat(files.get("cartoes.csv")).startsWith("﻿nome;bandeira;limite")
                .contains("Nubank;Mastercard;5000,00;");
        assertThat(files.get("compras.csv"))
                .contains("10/12/2026;\"'=HYPERLINK(\"\"x\"\"); sofá\";3000,00;3;Nubank;Casa\r\n");
        assertThat(files.get("parcelas.csv").lines()).hasSize(4);
        assertThat(files.get("contas-fixas.csv")).contains("Streaming;40,00;mensal;5;;01/2027;;Nubank;");
        assertThat(files.get("rendas.csv")).contains("Salário;líquido;5000,00;5000,00;mensal;");
        assertThat(files.get("saldo-inicial.csv"))
                .contains(YearMonth.now(TimeConfig.ZONE).format(DateTimeFormatter.ofPattern("MM/yyyy")) + ";-150,75");
        assertThat(files.get("aportes.csv")).contains("Chile;05/01/2026;500,00");
        assertThat(files.get("seguranca.csv")).contains("desativada");
        assertThat(files.get("LEIA-ME.txt")).contains("- compras.csv (1 linha)", "- parcelas.csv (3 linhas)");
    }

    /** Cada um baixa só o que é seu. */
    @Test
    void shouldNotExportDataOfOtherUsers() throws Exception {
        String other = registerAndGetAuthorization(mvc);
        mvc.post().uri("/api/v1/cards").header(HttpHeaders.AUTHORIZATION, other)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Cartão da Bia\",\"brand\":\"VISA\",\"creditLimit\":1000.00,\"dueDay\":10,\"closingDaysBeforeDue\":7}")
                .exchange();

        Map<String, String> files = unzip(export(authorization).getResponse().getContentAsByteArray());

        assertThat(files.get("cartoes.csv").lines()).hasSize(1);
        assertThat(String.join("", files.values())).doesNotContain("Cartão da Bia");
    }

    @Test
    void shouldLimitExportsPerHour() {
        for (int i = 0; i < DataExportService.MAX_EXPORTS; i++) {
            assertThat(export(authorization)).hasStatusOk();
        }
        assertThat(export(authorization)).hasStatus(429);
    }

    @Test
    void shouldRequireToken() {
        assertThat(mvc.get().uri("/api/v1/account/export")).hasStatus(401);
    }

    private MvcTestResult export(String authorizationHeader) {
        return mvc.get().uri("/api/v1/account/export").header(HttpHeaders.AUTHORIZATION, authorizationHeader)
                .exchange();
    }

    private MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private static Map<String, String> unzip(byte[] zip) throws IOException {
        Map<String, String> files = new LinkedHashMap<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                files.put(entry.getName(), new String(in.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        return files;
    }
}
