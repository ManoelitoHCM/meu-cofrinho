package com.meucofrinho.auth;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.auth.MfaDtos.MfaStatusResponse;
import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** seguranca.csv da cópia dos dados (D-183): só se o MFA está ligado. Segredo e códigos nunca saem. */
@Component
class SecurityExporter implements UserDataExporter {

    private final MfaService mfaService;

    SecurityExporter(MfaService mfaService) {
        this.mfaService = mfaService;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        MfaStatusResponse status = mfaService.status(userId);
        return List.of(new CsvFile("seguranca.csv",
                List.of("verificação em duas etapas", "códigos de recuperação restantes"),
                List.of(List.of(status.enabled() ? "ativada" : "desativada",
                        Integer.toString(status.recoveryCodesLeft())))));
    }
}
