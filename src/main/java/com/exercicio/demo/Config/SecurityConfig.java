package com.exercicio.demo.Config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.exercicio.demo.Service.TokenService;

import jakarta.servlet.http.HttpServletResponse;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            TokenService tokenService) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // Rotas usadas antes de a pessoa entrar na conta
                .requestMatchers(HttpMethod.POST,
                    "/api/usuarios/register",
                    "/api/usuarios/verify",
                    "/api/usuarios/login",
                    "/api/usuarios/esqueci-senha",
                    "/api/usuarios/validar-codigo-redefinicao",
                    "/api/usuarios/redefinir-senha"
                ).permitAll()
                // Esta rota já exige a senha atual
                .requestMatchers(HttpMethod.PUT,
                    "/api/usuarios/alterar-senha"
                ).permitAll()
                // Qualquer outra rota da API exige login
                .requestMatchers("/api/**").authenticated()
                // Páginas e arquivos do site
                .anyRequest().permitAll()
            )
            .exceptionHandling(erros -> erros
                .authenticationEntryPoint((request, response, erro) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json;charset=UTF-8");
                    response.getWriter().write(
                        "{\"message\":\"Sessão expirada. Entre na sua conta novamente.\"}"
                    );
                })
            )
            .addFilterBefore(
                new TokenFilter(tokenService),
                UsernamePasswordAuthenticationFilter.class
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(List.of("*"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS", "HEAD"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    // Bean declarado explicitamente como BCryptPasswordEncoder para atender o UsuarioService
    @Bean
    public BCryptPasswordEncoder bcryptPasswordEncoder() {
        return new BCryptPasswordEncoder();
    }
}