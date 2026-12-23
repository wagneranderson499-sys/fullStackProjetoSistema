package com.exercicio.demo.Config;

import java.io.IOException;
import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.exercicio.demo.Service.TokenService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Identifica o usuário a partir do cabeçalho "Authorization: Bearer ...". */
public class TokenFilter extends OncePerRequestFilter {

    private static final String PREFIXO = "Bearer ";

    private final TokenService tokenService;

    public TokenFilter(TokenService tokenService) {
        this.tokenService = tokenService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String cabecalho = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (cabecalho != null && cabecalho.startsWith(PREFIXO)) {
            tokenService.validar(cabecalho.substring(PREFIXO.length()).trim())
                .ifPresent(id -> {
                    SecurityContext contexto =
                        SecurityContextHolder.createEmptyContext();
                    contexto.setAuthentication(
                        new UsernamePasswordAuthenticationToken(id, null, List.of())
                    );
                    SecurityContextHolder.setContext(contexto);
                });
        }

        chain.doFilter(request, response);
    }
}
