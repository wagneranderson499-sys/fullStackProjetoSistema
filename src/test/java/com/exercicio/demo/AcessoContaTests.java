package com.exercicio.demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.exercicio.demo.Model.Usuario;
import com.exercicio.demo.Repository.UsuarioRepository;
import com.exercicio.demo.Service.UsuarioService;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class AcessoContaTests {

    private static final String API = "/api/usuarios";

    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository repository;
    @Autowired UsuarioService service;
    @Autowired ObjectMapper json;

    private Usuario ana;
    private Usuario bia;

    @BeforeEach
    void preparar() {
        repository.deleteAll();
        ana = service.cadastrar("Ana", "ana@exemplo.com", "SenhaAna@1");
        bia = service.cadastrar("Bia", "bia@exemplo.com", "SenhaBia@1");
    }

    private String entrar(String email, String senha) throws Exception {
        String corpo = mvc.perform(post(API + "/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}"))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(corpo).get("token").asText();
    }

    @Test
    void semLoginNaoAcessaConta() throws Exception {
        mvc.perform(get(API + "/" + ana.getId())).andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/me")).andExpect(status().isUnauthorized());
        mvc.perform(put(API + "/" + ana.getId() + "/saldo")
            .contentType(MediaType.APPLICATION_JSON).content("{\"saldo\":999}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(put(API + "/" + ana.getId() + "/nome")
            .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"X\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post(API + "/" + ana.getId() + "/solicitar-redefinicao"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void naoAcessaContaDeOutraPessoa() throws Exception {
        String token = entrar("bia@exemplo.com", "SenhaBia@1");

        mvc.perform(get(API + "/" + ana.getId()).header("Authorization", token))
            .andExpect(status().isForbidden());
        mvc.perform(put(API + "/" + ana.getId() + "/saldo").header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"saldo\":999}"))
            .andExpect(status().isForbidden());
        mvc.perform(put(API + "/" + ana.getId() + "/nome").header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"X\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(post(API + "/" + ana.getId() + "/solicitar-redefinicao")
            .header("Authorization", token)).andExpect(status().isForbidden());

        Usuario depois = repository.findById(ana.getId()).orElseThrow();
        assertEquals("Ana", depois.getNome());
        assertEquals(0, depois.getSaldo().compareTo(BigDecimal.ZERO));
    }

    @Test
    void acessaPropriaConta() throws Exception {
        String token = entrar("ana@exemplo.com", "SenhaAna@1");

        mvc.perform(get(API + "/me").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Ana"));
        mvc.perform(put(API + "/" + ana.getId() + "/nome").header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Ana Clara\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Ana Clara"));
        mvc.perform(put(API + "/" + ana.getId() + "/saldo").header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"saldo\":50}"))
            .andExpect(status().isOk());
    }

    @Test
    void recusaTokenAdulterado() throws Exception {
        String token = entrar("bia@exemplo.com", "SenhaBia@1");
        String trocado = token.replaceFirst(
            "Bearer " + bia.getId() + "\\.", "Bearer " + ana.getId() + ".");

        mvc.perform(get(API + "/me").header("Authorization", trocado))
            .andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/me").header("Authorization", "Bearer lixo"))
            .andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/me")
            .header("Authorization", "Bearer " + ana.getId() + ".1.abc"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void trocarSenhaDerrubaSessaoAntigaEDevolveTokenNovo() throws Exception {
        String antigo = entrar("ana@exemplo.com", "SenhaAna@1");

        String corpo = mvc.perform(put(API + "/alterar-senha")
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"ana@exemplo.com\",\"senhaAtual\":\"SenhaAna@1\","
                + "\"novaSenha\":\"OutraSenha@2\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String novo = "Bearer " + json.readTree(corpo).get("token").asText();

        mvc.perform(get(API + "/me").header("Authorization", antigo))
            .andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/me").header("Authorization", novo))
            .andExpect(status().isOk());
    }

    @Test
    void cadastroESiteContinuamAbertos() throws Exception {
        mvc.perform(post(API + "/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"nome\":\"Caio\",\"email\":\"caio@exemplo.com\",\"senha\":\"SenhaCaio@1\"}"))
            .andExpect(status().isOk());
        mvc.perform(get("/telaLogin.html")).andExpect(status().isOk());
        mvc.perform(get("/index.html")).andExpect(status().isOk());
    }
}
