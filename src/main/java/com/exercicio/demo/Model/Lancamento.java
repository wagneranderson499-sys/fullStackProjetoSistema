package com.exercicio.demo.Model;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

@Entity
@Table(name = "lancamentos", schema = "app")
@IdClass(LancamentoId.class)
public class Lancamento {

    @Id
    private Long usuarioId;

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, length = 10)
    private String tipo;

    @Column(nullable = false, length = 120)
    private String descricao;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal valor;

    @Column(nullable = false, length = 60)
    private String categoria;

    @Column(nullable = false)
    private LocalDate data;

    // Preenchidos só quando o lançamento se repete por vários meses
    @Column(length = 64)
    private String serie;
    private Integer parcela;
    private Integer parcelas;

    protected Lancamento() {
    }

    public Lancamento(Long usuarioId, String id) {
        this.usuarioId = usuarioId;
        this.id = id;
    }

    public void preencher(
            String tipo,
            String descricao,
            BigDecimal valor,
            String categoria,
            LocalDate data,
            String serie,
            Integer parcela,
            Integer parcelas) {

        this.tipo = tipo;
        this.descricao = descricao;
        this.valor = valor;
        this.categoria = categoria;
        this.data = data;
        this.serie = serie;
        this.parcela = parcela;
        this.parcelas = parcelas;
    }

    public String getId() {
        return id;
    }

    public String getTipo() {
        return tipo;
    }

    public String getDescricao() {
        return descricao;
    }

    public BigDecimal getValor() {
        return valor;
    }

    public String getCategoria() {
        return categoria;
    }

    public LocalDate getData() {
        return data;
    }

    public String getSerie() {
        return serie;
    }

    public Integer getParcela() {
        return parcela;
    }

    public Integer getParcelas() {
        return parcelas;
    }
}
