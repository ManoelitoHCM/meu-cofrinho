package com.meucofrinho.auth;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.auth.MfaDtos.PasswordConfirmationRequest;
import com.meucofrinho.shared.CurrentUserId;

import jakarta.validation.Valid;

/** Conta da pessoa logada. Por enquanto, só a exclusão. */
@RestController
@RequestMapping("/api/v1/account")
class AccountController {

    private final AccountService accountService;

    AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    /** DELETE com corpo: a senha vai no JSON, nunca na URL (URLs ficam nos logs). */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @Valid @RequestBody PasswordConfirmationRequest request) {
        accountService.delete(userId, request.password());
    }
}
