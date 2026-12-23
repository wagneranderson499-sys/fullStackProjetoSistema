package com.exercicio.demo.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public final class SincronizacaoDTO {

    private SincronizacaoDTO() {
    }

    /** A data vai e volta como AAAA-MM-DD. */
    public record Item(
        String id,
        String tipo,
        String descricao,
        BigDecimal valor,
        String categoria,
        String data,
        String serie,
        Integer parcela,
        Integer parcelas
    ) {
    }

    public record Ajustes(
        BigDecimal saldoInicial,
        List<String> categorias,
        Map<String, BigDecimal> limites
    ) {
    }

    /**
     * @param ajustes        mudanças feitas no aparelho; campo nulo não mexe em nada
     * @param primeiroEnvio  o que o aparelho já tinha antes de existir sincronização;
     *                       só completa o que falta na conta
     */
    public record Pedido(
        List<Item> salvar,
        List<String> excluir,
        Ajustes ajustes,
        Ajustes primeiroEnvio
    ) {
    }

    public record Resposta(
        List<Item> lancamentos,
        Ajustes ajustes,
        List<String> recusados
    ) {
    }
}
