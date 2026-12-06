package com.meucofrinho.auth;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.auth.AuthDtos.LoginRequest;
import com.meucofrinho.auth.AuthDtos.RefreshRequest;
import com.meucofrinho.auth.AuthDtos.RegisterRequest;
import com.meucofrinho.auth.AuthDtos.TokenResponse;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;

/** @SecurityRequirements vazio: na documentação, estas rotas aparecem sem exigir token. */
@RestController
@RequestMapping("/api/v1/auth")
@SecurityRequirements
class AuthController {

    /**
     * "type" do ProblemDetail (RFC 9457) que diz ao app: a senha está certa, falta o código do MFA.
     * O app compara o type, nunca o texto da mensagem, que pode mudar.
     */
    static final URI MFA_REQUIRED_TYPE = URI.create("urn:meu-cofrinho:problem:mfa-required");

    private final AuthService authService;

    AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    TokenResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    TokenResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/refresh")
    TokenResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@Valid @RequestBody RefreshRequest request) {
        authService.logout(request.refreshToken());
    }

    /** Tratado aqui, e não no GlobalExceptionHandler, porque só o login lança e o type é do módulo auth. */
    @ExceptionHandler(MfaRequiredException.class)
    ProblemDetail handleMfaRequired(MfaRequiredException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
        problem.setType(MFA_REQUIRED_TYPE);
        problem.setTitle("Verificação em duas etapas");
        return problem;
    }
}
