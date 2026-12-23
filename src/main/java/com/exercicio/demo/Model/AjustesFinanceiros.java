package com.exercicio.demo.Model;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Saldo inicial, categorias e limites. Campo nulo quer dizer "nunca foi definido". */
@Entity
@Table(name = "ajustes_financeiros", schema = "app")
public class AjustesFinanceiros {

    @Id
    private Long usuarioId;

    @Column(precision = 14, scale = 2)
    private BigDecimal saldoInicial;

    // Lista e mapa guardados em JSON
    @Column(columnDefinition = "text")
    private String categorias;

    @Column(columnDefinition = "text")
    private String limites;

    protected AjustesFinanceiros() {
    }

    public AjustesFinanceiros(Long usuarioId) {
        this.usuarioId = usuarioId;
    }

    public BigDecimal getSaldoInicial() {
        return saldoInicial;
    }

    public void setSaldoInicial(BigDecimal saldoInicial) {
        this.saldoInicial = saldoInicial;
    }

    public String getCategorias() {
        return categorias;
    }

    public void setCategorias(String categorias) {
        this.categorias = categorias;
    }

    public String getLimites() {
        return limites;
    }

    public void setLimites(String limites) {
        this.limites = limites;
    }
}
