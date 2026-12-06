package com.meucofrinho.shared;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Recusa corpo de requisição acima de 1 MB (413) e corpo sem tamanho declarado (411).
 * Nenhuma chamada do app chega perto disso; o limite impede que um corpo gigante esgote a memória da API.
 * Roda antes de tudo, inclusive da segurança, para não gastar nada com a requisição.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RequestSizeLimitFilter extends OncePerRequestFilter {

    static final long MAX_BODY_BYTES = 1024 * 1024;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long length = request.getContentLengthLong();
        if (length > MAX_BODY_BYTES) {
            reject(response, HttpStatus.CONTENT_TOO_LARGE, "Corpo grande demais",
                    "O corpo da requisição passa de 1 MB.");
            return;
        }
        // Sem Content-Length e com Transfer-Encoding (chunked), o tamanho só se sabe lendo tudo.
        // O navegador e o app sempre mandam o tamanho, então isso só barra quem tenta contornar o limite.
        if (length < 0 && request.getHeader(HttpHeaders.TRANSFER_ENCODING) != null) {
            reject(response, HttpStatus.LENGTH_REQUIRED, "Tamanho obrigatório",
                    "Informe o tamanho do corpo da requisição (Content-Length).");
            return;
        }
        chain.doFilter(request, response);
    }

    /** Responde no formato ProblemDetail, como o resto da API (aqui ainda não há controller nem handler). */
    private static void reject(HttpServletResponse response, HttpStatus status, String title, String detail)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("""
                {"type":"about:blank","title":"%s","status":%d,"detail":"%s"}"""
                .formatted(title, status.value(), detail));
    }
}
