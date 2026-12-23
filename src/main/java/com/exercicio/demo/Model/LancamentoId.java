package com.exercicio.demo.Model;

import java.io.Serializable;
import java.util.Objects;

/** O id é criado no aparelho, então só é único dentro da mesma conta. */
public class LancamentoId implements Serializable {

    private Long usuarioId;
    private String id;

    public LancamentoId() {
    }

    public LancamentoId(Long usuarioId, String id) {
        this.usuarioId = usuarioId;
        this.id = id;
    }

    @Override
    public boolean equals(Object outro) {
        return outro instanceof LancamentoId chave
            && Objects.equals(usuarioId, chave.usuarioId)
            && Objects.equals(id, chave.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(usuarioId, id);
    }
}
