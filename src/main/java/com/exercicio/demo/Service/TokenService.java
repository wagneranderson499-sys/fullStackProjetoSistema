package com.exercicio.demo.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.exercicio.demo.Model.Usuario;
import com.exercicio.demo.Repository.UsuarioRepository;

/**
 * Gera e confere o token de sessão enviado no cabeçalho Authorization.
 *
 * Formato: id.expiracao.assinatura. A assinatura inclui o hash da senha,
 * então trocar a senha derruba as sessões abertas antes da troca.
 */
@Service
public class TokenService {

    private static final Duration VALIDADE = Duration.ofDays(30);

    private final UsuarioRepository repository;
    private final byte[] segredo;

    public TokenService(
            UsuarioRepository repository,
            @Value("${auth.token.secret:}") String segredo) {

        this.repository = repository;

        if (segredo == null || segredo.isBlank()) {
            // Sem segredo configurado, as sessões valem até o servidor reiniciar.
            this.segredo = new byte[32];
            new SecureRandom().nextBytes(this.segredo);
        } else {
            this.segredo = segredo.getBytes(StandardCharsets.UTF_8);
        }
    }

    public String gerar(Usuario usuario) {
        return gerar(usuario, Instant.now().plus(VALIDADE));
    }

    String gerar(Usuario usuario, Instant expiracao) {
        String dados = usuario.getId() + "." + expiracao.getEpochSecond();
        return dados + "." + assinar(dados, usuario);
    }

    /** Devolve o id do usuário quando o token é autêntico e está no prazo. */
    public Optional<Long> validar(String token) {
        String[] partes = token.split("\\.", -1);
        if (partes.length != 3) {
            return Optional.empty();
        }

        long id;
        long expiracao;
        try {
            id = Long.parseLong(partes[0]);
            expiracao = Long.parseLong(partes[1]);
        } catch (NumberFormatException e) {
            return Optional.empty();
        }

        if (Instant.now().getEpochSecond() >= expiracao) {
            return Optional.empty();
        }

        return repository.findById(id)
            .filter(usuario -> MessageDigest.isEqual(
                assinar(id + "." + expiracao, usuario)
                    .getBytes(StandardCharsets.UTF_8),
                partes[2].getBytes(StandardCharsets.UTF_8)
            ))
            .map(Usuario::getId);
    }

    private String assinar(String dados, Usuario usuario) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(segredo, "HmacSHA256"));
            mac.update("financecontrol-sessao|".getBytes(StandardCharsets.UTF_8));
            mac.update(dados.getBytes(StandardCharsets.UTF_8));
            mac.update(("|" + usuario.getSenha()).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(mac.doFinal());
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException("Não foi possível assinar o token.", e);
        }
    }
}
