package com.exercicio.demo.Model;

import java.io.Serializable;

/** O id é criado no aparelho, então só é único dentro da mesma conta. */
public record LancamentoId(Long usuarioId, String id) implements Serializable {
}
