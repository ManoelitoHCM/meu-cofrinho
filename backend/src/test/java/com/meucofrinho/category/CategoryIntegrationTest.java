package com.meucofrinho.category;

import static com.meucofrinho.TestUsers.read;
import static com.meucofrinho.TestUsers.registerAndGetAuthorization;
import static org.assertj.core.api.Assertions.assertThat;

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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CategoryIntegrationTest {

    @Autowired
    MockMvcTester mvc;

    private String authorization;

    @BeforeEach
    void setUp() throws Exception {
        authorization = registerAndGetAuthorization(mvc);
    }

    @Test
    void shouldCreateCategoryWithUpperCaseColor() {
        assertThat(post("{\"name\":\"Mercado\",\"color\":\"#22aa55\"}", authorization))
                .hasStatus(201)
                .bodyJson().extractingPath("$.color").isEqualTo("#22AA55");
    }

    @Test
    void shouldRejectDuplicateNameIgnoringCase() {
        post("{\"name\":\"Mercado\"}", authorization);

        assertThat(post("{\"name\":\"  mercado \"}", authorization)).hasStatus(409);
    }

    @Test
    void shouldAllowSameNameForDifferentUsers() throws Exception {
        post("{\"name\":\"Mercado\"}", authorization);

        assertThat(post("{\"name\":\"Mercado\"}", registerAndGetAuthorization(mvc))).hasStatus(201);
    }

    @Test
    void shouldRejectRenameToExistingName() throws Exception {
        post("{\"name\":\"Mercado\"}", authorization);
        String id = read(post("{\"name\":\"Lazer\"}", authorization), "$.id");

        assertThat(put(id, "{\"name\":\"MERCADO\"}", authorization)).hasStatus(409);
        // Manter o próprio nome (mudando só a cor) não é conflito.
        assertThat(put(id, "{\"name\":\"Lazer\",\"color\":\"#000000\"}", authorization)).hasStatusOk();
    }

    @Test
    void shouldRejectInvalidColor() {
        assertThat(post("{\"name\":\"Mercado\",\"color\":\"verde\"}", authorization))
                .hasStatus(400)
                .bodyJson().extractingPath("$.errors.color").isNotNull();
    }

    @Test
    void shouldNotAccessAnotherUsersCategory() throws Exception {
        String id = read(post("{\"name\":\"Mercado\"}", registerAndGetAuthorization(mvc)), "$.id");

        assertThat(mvc.get().uri("/api/v1/categories/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(404);
        assertThat(put(id, "{\"name\":\"Invadido\"}", authorization)).hasStatus(404);
        assertThat(mvc.delete().uri("/api/v1/categories/" + id).header(HttpHeaders.AUTHORIZATION, authorization))
                .hasStatus(404);
    }

    @Test
    void shouldListOwnCategoriesSortedByName() {
        post("{\"name\":\"Transporte\"}", authorization);
        post("{\"name\":\"Lazer\"}", authorization);

        MvcTestResult list = mvc.get().uri("/api/v1/categories")
                .header(HttpHeaders.AUTHORIZATION, authorization).exchange();

        assertThat(list).bodyJson().extractingPath("$.content[0].name").isEqualTo("Lazer");
        assertThat(list).bodyJson().extractingPath("$.totalElements").isEqualTo(2);
    }

    private MvcTestResult post(String json, String authorization) {
        return mvc.post().uri("/api/v1/categories").header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private MvcTestResult put(String id, String json, String authorization) {
        return mvc.put().uri("/api/v1/categories/" + id).header(HttpHeaders.AUTHORIZATION, authorization)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }
}
