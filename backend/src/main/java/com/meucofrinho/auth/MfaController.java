package com.meucofrinho.auth;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.auth.MfaDtos.MfaEnableRequest;
import com.meucofrinho.auth.MfaDtos.MfaEnableResponse;
import com.meucofrinho.auth.MfaDtos.MfaSetupResponse;
import com.meucofrinho.auth.MfaDtos.MfaStatusResponse;
import com.meucofrinho.auth.MfaDtos.PasswordConfirmationRequest;
import com.meucofrinho.shared.CurrentUserId;

import jakarta.validation.Valid;

/**
 * Verificação em duas etapas da pessoa logada. Fica em /account, e não em /auth: as rotas /auth são
 * abertas (sem token), e o front não manda o token para elas.
 */
@RestController
@RequestMapping("/api/v1/account/mfa")
class MfaController {

    private final MfaService mfaService;

    MfaController(MfaService mfaService) {
        this.mfaService = mfaService;
    }

    @GetMapping
    MfaStatusResponse status(@CurrentUserId UUID userId) {
        return mfaService.status(userId);
    }

    @PostMapping("/setup")
    MfaSetupResponse setup(@CurrentUserId UUID userId) {
        return mfaService.setup(userId);
    }

    @PostMapping("/enable")
    MfaEnableResponse enable(@CurrentUserId UUID userId, @Valid @RequestBody MfaEnableRequest request) {
        return mfaService.enable(userId, request.code());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void disable(@CurrentUserId UUID userId, @Valid @RequestBody PasswordConfirmationRequest request) {
        mfaService.disable(userId, request.password());
    }
}
