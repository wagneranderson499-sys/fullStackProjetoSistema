package com.exercicio.demo.Controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.exercicio.demo.Service.SincronizacaoService;
import com.exercicio.demo.dto.SincronizacaoDTO.Pedido;
import com.exercicio.demo.dto.SincronizacaoDTO.Resposta;

/** O dono dos dados vem sempre do token, nunca do que o aparelho envia. */
@RestController
@RequestMapping("/api/dados")
public class SincronizacaoController {

    private final SincronizacaoService service;

    public SincronizacaoController(SincronizacaoService service) {
        this.service = service;
    }

    @PostMapping("/sincronizar")
    public Resposta sincronizar(
            @AuthenticationPrincipal Long usuarioLogadoId,
            @RequestBody Pedido pedido) {

        return service.sincronizar(usuarioLogadoId, pedido);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> pedidoInvalido(IllegalArgumentException erro) {
        return ResponseEntity.badRequest().body(Map.of("message", erro.getMessage()));
    }
}
