package com.meucofrinho.couple;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.meucofrinho.shared.CurrentUserId;

import jakarta.validation.Valid;

/**
 * Rotas do casal. Nenhuma recebe o id do parceiro: tudo parte de quem está logado, então não há
 * id para trocar na URL e espiar a conta de outra pessoa (D-169).
 */
@RestController
@RequestMapping("/api/v1/couple")
class CoupleController {

    private final CoupleService service;

    CoupleController(CoupleService service) {
        this.service = service;
    }

    @GetMapping
    CoupleResponse get(@CurrentUserId UUID userId) {
        return service.get(userId);
    }

    @PostMapping("/invite")
    @ResponseStatus(HttpStatus.CREATED)
    CoupleInviteResponse createInvite(@CurrentUserId UUID userId) {
        return service.createInvite(userId);
    }

    @DeleteMapping("/invite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelInvite(@CurrentUserId UUID userId) {
        service.cancelInvite(userId);
    }

    @PostMapping("/join")
    CoupleResponse join(@CurrentUserId UUID userId, @Valid @RequestBody JoinCoupleRequest request) {
        return service.join(userId, request.code());
    }

    @PutMapping("/sharing")
    CoupleResponse updateSharing(@CurrentUserId UUID userId, @Valid @RequestBody CoupleSharingRequest request) {
        return service.updateSharing(userId, request.shareMonthlyTotal());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unlink(@CurrentUserId UUID userId) {
        service.unlink(userId);
    }
}
