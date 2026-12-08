package com.meucofrinho.couple;

import java.time.YearMonth;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
    private final SettlementService settlements;

    CoupleController(CoupleService service, SettlementService settlements) {
        this.service = service;
        this.settlements = settlements;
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

    @PutMapping("/income-split")
    CoupleResponse updateIncomeSplit(@CurrentUserId UUID userId, @Valid @RequestBody CoupleIncomeSplitRequest request) {
        return service.updateIncomeSplit(userId, request.shareIncome());
    }

    /** O acerto do mês (padrão: o mês atual). Mês que ainda não começou: 422. */
    @GetMapping("/settlement")
    SettlementResponse settlement(@CurrentUserId UUID userId, @RequestParam(required = false) YearMonth month) {
        return settlements.settlement(userId, month);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unlink(@CurrentUserId UUID userId) {
        service.unlink(userId);
    }
}
