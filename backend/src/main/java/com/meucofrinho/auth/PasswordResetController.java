package com.meucofrinho.auth;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.auth.PasswordResetDtos.PasswordResetConfirmRequest;
import com.meucofrinho.auth.PasswordResetDtos.PasswordResetRequest;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;

/**
 * Esqueci minha senha (D-206). Sem login, com o mesmo limite por IP do login e do cadastro.
 * O pedido responde 204 com ou sem conta para o e-mail.
 */
@RestController
@RequestMapping("/api/v1/auth/password-reset")
@SecurityRequirements
class PasswordResetController {

    private final PasswordResetService service;

    PasswordResetController(PasswordResetService service) {
        this.service = service;
    }

    @PostMapping("/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void request(@Valid @RequestBody PasswordResetRequest request) {
        service.request(request.email());
    }

    /** Link inválido, vencido ou já usado: 422. */
    @PostMapping("/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void confirm(@Valid @RequestBody PasswordResetConfirmRequest request) {
        service.confirm(request.token(), request.newPassword());
    }

    @ExceptionHandler(PasswordResetUnavailableException.class)
    ProblemDetail handleUnavailable(PasswordResetUnavailableException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
    }
}
