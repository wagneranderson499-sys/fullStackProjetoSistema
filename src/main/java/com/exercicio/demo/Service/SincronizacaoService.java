package com.exercicio.demo.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.exercicio.demo.Model.AjustesFinanceiros;
import com.exercicio.demo.Model.Lancamento;
import com.exercicio.demo.Repository.AjustesFinanceirosRepository;
import com.exercicio.demo.Repository.LancamentoRepository;
import com.exercicio.demo.dto.SincronizacaoDTO.Ajustes;
import com.exercicio.demo.dto.SincronizacaoDTO.Item;
import com.exercicio.demo.dto.SincronizacaoDTO.Pedido;
import com.exercicio.demo.dto.SincronizacaoDTO.Resposta;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.persistence.EntityManager;

/**
 * Recebe o que mudou no aparelho e devolve tudo o que está na conta.
 * Repetir o mesmo envio não duplica nada, então o aparelho pode tentar de novo
 * sempre que a conexão cair.
 */
@Service
public class SincronizacaoService {

    private static final int MAXIMO_POR_ENVIO = 1000;
    private static final int MAXIMO_CATEGORIAS = 100;
    private static final BigDecimal VALOR_MAXIMO = new BigDecimal("999999999.99");

    private final LancamentoRepository lancamentos;
    private final AjustesFinanceirosRepository ajustes;
    private final EntityManager entityManager;
    private final ObjectMapper json;

    public SincronizacaoService(
            LancamentoRepository lancamentos,
            AjustesFinanceirosRepository ajustes,
            EntityManager entityManager,
            ObjectMapper json) {

        this.lancamentos = lancamentos;
        this.ajustes = ajustes;
        this.entityManager = entityManager;
        this.json = json;
    }

    @Transactional
    public Resposta sincronizar(Long usuarioId, Pedido pedido) {
        List<Item> salvar = pedido.salvar() == null ? List.of() : pedido.salvar();
        List<String> excluir = pedido.excluir() == null ? List.of() : pedido.excluir();

        if (salvar.size() > MAXIMO_POR_ENVIO || excluir.size() > MAXIMO_POR_ENVIO) {
            throw new IllegalArgumentException(
                "Envie no máximo " + MAXIMO_POR_ENVIO + " lançamentos por vez.");
        }

        if (!excluir.isEmpty()) {
            lancamentos.excluir(usuarioId, excluir);
        }
        List<String> recusados = gravar(usuarioId, salvar);
        AjustesFinanceiros conta = gravarAjustes(usuarioId, pedido);

        entityManager.flush();

        return new Resposta(
            lancamentos.listar(usuarioId).stream().map(this::paraItem).toList(),
            paraAjustes(conta),
            recusados
        );
    }

    private List<String> gravar(Long usuarioId, List<Item> itens) {
        List<String> recusados = new ArrayList<>();
        Map<String, Item> validos = new LinkedHashMap<>();

        for (Item item : itens) {
            if (item != null && valido(item)) {
                validos.put(item.id(), item);
            } else if (item != null && item.id() != null) {
                recusados.add(item.id());
            }
        }
        if (validos.isEmpty()) {
            return recusados;
        }

        Map<String, Lancamento> existentes = lancamentos
            .buscar(usuarioId, validos.keySet()).stream()
            .collect(Collectors.toMap(Lancamento::getId, Function.identity()));

        validos.values().forEach(item -> {
            Lancamento lancamento = existentes.get(item.id());
            boolean novo = lancamento == null;
            if (novo) {
                lancamento = new Lancamento(usuarioId, item.id());
            }

            boolean receita = "receita".equals(item.tipo());
            lancamento.preencher(
                receita ? "receita" : "despesa",
                texto(item.descricao(), 120, "Sem descrição"),
                item.valor().setScale(2, RoundingMode.HALF_UP),
                texto(item.categoria(), 60, receita ? "Outras receitas" : "Outros"),
                LocalDate.parse(item.data()),
                item.serie() == null ? null : texto(item.serie(), 64, null),
                item.parcela(),
                item.parcelas()
            );
            if (novo) {
                entityManager.persist(lancamento);
            }
        });
        return recusados;
    }

    private boolean valido(Item item) {
        if (item.id() == null || item.id().isBlank() || item.id().length() > 64
                || item.valor() == null || item.data() == null) {
            return false;
        }
        BigDecimal valor = item.valor().setScale(2, RoundingMode.HALF_UP);
        if (valor.signum() <= 0 || valor.compareTo(VALOR_MAXIMO) > 0) {
            return false;
        }
        try {
            int ano = LocalDate.parse(item.data()).getYear();
            return ano >= 1900 && ano <= 2200;
        } catch (DateTimeParseException e) {
            return false;
        }
    }

    private AjustesFinanceiros gravarAjustes(Long usuarioId, Pedido pedido) {
        AjustesFinanceiros conta = ajustes.findById(usuarioId).orElse(null);
        Ajustes mudancas = pedido.ajustes();
        Ajustes primeiro = pedido.primeiroEnvio();
        if (mudancas == null && primeiro == null) {
            return conta;
        }
        if (conta == null) {
            conta = new AjustesFinanceiros(usuarioId);
            entityManager.persist(conta);
        }

        if (primeiro != null) {
            if (conta.getSaldoInicial() == null && primeiro.saldoInicial() != null) {
                conta.setSaldoInicial(saldo(primeiro.saldoInicial()));
            }
            if (conta.getLimites() == null && primeiro.limites() != null) {
                conta.setLimites(escrever(limites(primeiro.limites())));
            }
            if (primeiro.categorias() != null) {
                // Junta as categorias criadas em cada aparelho
                List<String> todas = new ArrayList<>(lerCategorias(conta));
                todas.addAll(primeiro.categorias());
                conta.setCategorias(escrever(categorias(todas)));
            }
        }
        if (mudancas != null) {
            if (mudancas.saldoInicial() != null) {
                conta.setSaldoInicial(saldo(mudancas.saldoInicial()));
            }
            if (mudancas.limites() != null) {
                conta.setLimites(escrever(limites(mudancas.limites())));
            }
            if (mudancas.categorias() != null && !categorias(mudancas.categorias()).isEmpty()) {
                conta.setCategorias(escrever(categorias(mudancas.categorias())));
            }
        }
        return conta;
    }

    private BigDecimal saldo(BigDecimal valor) {
        return valor.max(VALOR_MAXIMO.negate()).min(VALOR_MAXIMO)
            .setScale(2, RoundingMode.HALF_UP);
    }

    private List<String> categorias(List<String> nomes) {
        LinkedHashSet<String> unicas = new LinkedHashSet<>();
        for (String nome : nomes) {
            String limpo = texto(nome, 60, null);
            if (limpo != null && unicas.size() < MAXIMO_CATEGORIAS
                    && unicas.stream().noneMatch(limpo::equalsIgnoreCase)) {
                unicas.add(limpo);
            }
        }
        return List.copyOf(unicas);
    }

    private Map<String, BigDecimal> limites(Map<String, BigDecimal> recebidos) {
        Map<String, BigDecimal> validos = new LinkedHashMap<>();
        recebidos.forEach((nome, valor) -> {
            String limpo = texto(nome, 60, null);
            if (limpo != null && valor != null && valor.signum() > 0
                    && valor.compareTo(VALOR_MAXIMO) <= 0
                    && validos.size() < MAXIMO_CATEGORIAS) {
                validos.put(limpo, valor.setScale(2, RoundingMode.HALF_UP));
            }
        });
        return validos;
    }

    private String texto(String valor, int maximo, String padrao) {
        // O PostgreSQL não aceita o caractere nulo em textos
        String limpo = valor == null ? "" : valor.replace("\0", "").trim();
        if (limpo.isEmpty()) {
            return padrao;
        }
        return limpo.length() > maximo ? limpo.substring(0, maximo).trim() : limpo;
    }

    private Item paraItem(Lancamento l) {
        return new Item(l.getId(), l.getTipo(), l.getDescricao(), l.getValor(),
            l.getCategoria(), l.getData().toString(), l.getSerie(),
            l.getParcela(), l.getParcelas());
    }

    private Ajustes paraAjustes(AjustesFinanceiros conta) {
        if (conta == null) {
            return new Ajustes(null, null, null);
        }
        return new Ajustes(
            conta.getSaldoInicial(),
            conta.getCategorias() == null ? null : lerCategorias(conta),
            conta.getLimites() == null ? null
                : ler(conta.getLimites(), new TypeReference<Map<String, BigDecimal>>() { })
        );
    }

    private List<String> lerCategorias(AjustesFinanceiros conta) {
        return conta.getCategorias() == null ? List.of()
            : ler(conta.getCategorias(), new TypeReference<List<String>>() { });
    }

    private <T> T ler(String texto, TypeReference<T> tipo) {
        try {
            return json.readValue(texto, tipo);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Ajustes salvos em formato inválido.", e);
        }
    }

    private String escrever(Object valor) {
        try {
            return json.writeValueAsString(valor);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível salvar os ajustes.", e);
        }
    }
}
