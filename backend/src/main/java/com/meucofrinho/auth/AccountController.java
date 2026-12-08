package com.meucofrinho.auth;

import java.util.UUID;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.auth.AccountDtos.ChangeEmailRequest;
import com.meucofrinho.auth.AccountDtos.ChangeNameRequest;
import com.meucofrinho.auth.AccountDtos.ChangePasswordRequest;
import com.meucofrinho.auth.DataExportService.DataExport;
import com.meucofrinho.auth.MfaDtos.PasswordConfirmationRequest;
import com.meucofrinho.shared.CurrentUserId;
import com.meucofrinho.user.UserResponse;

import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;

/** Conta da pessoa logada: nome, e-mail, senha, cópia dos dados e exclusão. */
@RestController
@RequestMapping("/api/v1/account")
class AccountController {

    private final AccountService accountService;
    private final DataExportService dataExportService;

    AccountController(AccountService accountService, DataExportService dataExportService) {
        this.accountService = accountService;
        this.dataExportService = dataExportService;
    }

    @PutMapping("/name")
    UserResponse changeName(@CurrentUserId UUID userId, @Valid @RequestBody ChangeNameRequest request) {
        return accountService.changeName(userId, request.name());
    }

    /** Senha atual errada: 403. E-mail de outra conta: 409. Encerra as sessões dos outros aparelhos. */
    @PutMapping("/email")
    UserResponse changeEmail(@CurrentUserId UUID userId, @CurrentSessionId String sessionId,
            @Valid @RequestBody ChangeEmailRequest request) {
        return accountService.changeEmail(userId, request.email(), request.password(), sessionId);
    }

    /** Senha atual errada: 403. Encerra as sessões dos outros aparelhos. */
    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePassword(@CurrentUserId UUID userId, @CurrentSessionId String sessionId,
            @Valid @RequestBody ChangePasswordRequest request) {
        accountService.changePassword(userId, request.currentPassword(), request.newPassword(), sessionId);
    }

    /** ZIP com uma planilha (CSV) por assunto (D-183). No máximo 5 por hora: depois, 429. */
    @GetMapping(value = "/export", produces = "application/zip")
    @ApiResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = "application/zip", schema = @Schema(type = "string", format = "binary")))
    ResponseEntity<byte[]> export(@CurrentUserId UUID userId) {
        DataExport export = dataExportService.export(userId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(export.fileName()).build().toString())
                .body(export.zip());
    }

    /** DELETE com corpo: a senha vai no JSON, nunca na URL (URLs ficam nos logs). */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@CurrentUserId UUID userId, @Valid @RequestBody PasswordConfirmationRequest request) {
        accountService.delete(userId, request.password());
    }
}
