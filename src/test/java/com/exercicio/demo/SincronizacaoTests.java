package com.exercicio.demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.exercicio.demo.Repository.AjustesFinanceirosRepository;
import com.exercicio.demo.Repository.LancamentoRepository;
import com.exercicio.demo.Repository.UsuarioRepository;
import com.exercicio.demo.Service.TokenService;
import com.exercicio.demo.Service.UsuarioService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class SincronizacaoTests {

    private static final String ROTA = "/api/dados/sincronizar";
    private static final String MERCADO = """
        {"id":"a1","tipo":"despesa","descricao":"Mercado","valor":500,
         "categoria":"Alimentação","data":"2026-12-23"}""";

    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository usuarios;
    @Autowired LancamentoRepository lancamentos;
    @Autowired AjustesFinanceirosRepository ajustes;
    @Autowired UsuarioService service;
    @Autowired TokenService tokens;
    @Autowired ObjectMapper json;

    private String ana;
    private String bia;

    @BeforeEach
    void preparar() {
        lancamentos.deleteAll();
        ajustes.deleteAll();
        usuarios.deleteAll();
        ana = tokens.gerar(service.cadastrar("Ana", "ana@exemplo.com", "SenhaAna@1"));
        bia = tokens.gerar(service.cadastrar("Bia", "bia@exemplo.com", "SenhaBia@1"));
    }

    private JsonNode enviar(String token, String corpo) throws Exception {
        return json.readTree(mvc.perform(post(ROTA)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(corpo))
            .andExpect(status().isOk()).andReturn().getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
    }

    @Test
    void exigeLogin() throws Exception {
        mvc.perform(post(ROTA).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void salvaEDevolveSemDuplicar() throws Exception {
        enviar(ana, "{\"salvar\":[" + MERCADO + "]}");
        enviar(ana, "{\"salvar\":[" + MERCADO + "]}");
        JsonNode itens = enviar(ana, "{}").get("lancamentos");

        assertEquals(1, itens.size());
        assertEquals("Mercado", itens.get(0).get("descricao").asText());
        assertEquals("Alimentação", itens.get(0).get("categoria").asText());
        assertEquals("2026-12-23", itens.get(0).get("data").asText());
        assertEquals(500.0, itens.get(0).get("valor").asDouble());
    }

    @Test
    void contasNaoSeMisturamMesmoComIdIgual() throws Exception {
        enviar(ana, "{\"salvar\":[" + MERCADO + "]}");
        assertEquals(0, enviar(bia, "{}").get("lancamentos").size());

        enviar(bia, "{\"salvar\":[" + MERCADO.replace("Mercado", "Da Bia") + "]}");
        enviar(bia, "{\"excluir\":[\"a1\"]}");
        JsonNode daAna = enviar(ana, "{}").get("lancamentos");
        assertEquals(1, daAna.size());
        assertEquals("Mercado", daAna.get(0).get("descricao").asText());
    }

    @Test
    void editaEExclui() throws Exception {
        enviar(ana, "{\"salvar\":[" + MERCADO + "]}");
        JsonNode editado = enviar(ana, "{\"salvar\":[" + MERCADO.replace("500", "432.10") + "]}");
        assertEquals(432.10, editado.get("lancamentos").get(0).get("valor").asDouble());
        assertEquals(0, enviar(ana, "{\"excluir\":[\"a1\"]}").get("lancamentos").size());
    }

    @Test
    void recusaInvalidoESalvaOResto() throws Exception {
        JsonNode resposta = enviar(ana, "{\"salvar\":[" + MERCADO + ","
            + "{\"id\":\"zero\",\"valor\":0,\"data\":\"2026-12-01\"},"
            + "{\"id\":\"data\",\"valor\":5,\"data\":\"31/12/2026\"}]}");
        assertEquals(1, resposta.get("lancamentos").size());
        assertEquals(2, resposta.get("recusados").size());
    }

    @Test
    void completaCamposQueFaltam() throws Exception {
        JsonNode item = enviar(ana,
            "{\"salvar\":[{\"id\":\"r\",\"tipo\":\"receita\",\"valor\":10,\"data\":\"2026-12-01\"}]}")
            .get("lancamentos").get(0);
        assertEquals("Outras receitas", item.get("categoria").asText());
        assertEquals("Sem descrição", item.get("descricao").asText());
    }

    @Test
    void ajustesDaContaTemPrioridadeNoPrimeiroEnvio() throws Exception {
        assertTrue(enviar(ana, "{}").get("ajustes").get("saldoInicial").isNull());

        enviar(ana, "{\"primeiroEnvio\":{\"saldoInicial\":5000,\"categorias\":[\"Moradia\",\"Academia\"]}}");
        JsonNode depois = enviar(ana,
            "{\"primeiroEnvio\":{\"saldoInicial\":1,\"categorias\":[\"moradia\",\"Pets\"],"
            + "\"limites\":{\"Pets\":80}}}").get("ajustes");
        assertEquals(5000.0, depois.get("saldoInicial").asDouble());
        assertEquals("[\"Moradia\",\"Academia\",\"Pets\"]", depois.get("categorias").toString());
        assertEquals(80.0, depois.get("limites").get("Pets").asDouble());

        JsonNode mudou = enviar(ana,
            "{\"ajustes\":{\"saldoInicial\":0,\"categorias\":[\"Pets\"],\"limites\":{}}}").get("ajustes");
        assertEquals(0.0, mudou.get("saldoInicial").asDouble());
        assertEquals("[\"Pets\"]", mudou.get("categorias").toString());
        assertEquals(0, mudou.get("limites").size());
    }

    @Test
    void recusaEnvioGrandeDemais() throws Exception {
        String muitos = (MERCADO + ",").repeat(1001);
        mvc.perform(post(ROTA).header("Authorization", "Bearer " + ana)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"salvar\":[" + muitos.substring(0, muitos.length() - 1) + "]}"))
            .andExpect(status().isBadRequest());
    }
}
