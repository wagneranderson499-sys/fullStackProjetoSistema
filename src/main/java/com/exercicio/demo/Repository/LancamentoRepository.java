package com.exercicio.demo.Repository;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.exercicio.demo.Model.Lancamento;
import com.exercicio.demo.Model.LancamentoId;

public interface LancamentoRepository extends JpaRepository<Lancamento, LancamentoId> {

    @Query("select l from Lancamento l where l.usuarioId = :usuarioId order by l.data desc, l.id desc")
    List<Lancamento> listar(Long usuarioId);

    @Query("select l from Lancamento l where l.usuarioId = :usuarioId and l.id in :ids")
    List<Lancamento> buscar(Long usuarioId, Collection<String> ids);

    @Modifying
    @Query("delete from Lancamento l where l.usuarioId = :usuarioId and l.id in :ids")
    void excluir(Long usuarioId, Collection<String> ids);
}
