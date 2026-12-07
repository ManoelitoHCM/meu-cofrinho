package com.meucofrinho.auth;

import java.util.Set;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Impede a API de subir com as chaves de desenvolvimento fora do perfil dev (D-176).
 *
 * As chaves do application-dev.yml estão no repositório, que é público: com elas, qualquer pessoa
 * assinaria um access token válido para qualquer conta. A imagem Docker já sobe com o perfil prod
 * (sem perfil, o padrão seria dev). Esta trava pega o resto: as chaves de dev copiadas para o
 * JWT_SECRET ou a MFA_ENCRYPTION_KEY de um perfil que não é o dev. A API para aqui em vez de aceitar tokens forjados.
 */
@Component
class DevKeysGuard {

    /** As mesmas do application-dev.yml: mudou lá, mude aqui (o SecurityPropertiesTest confere). */
    static final Set<String> DEV_KEYS = Set.of(
            "Pfr1Ej5RA72iNrfoSYsnovbfkaDc0ihgfkMa0aioa/8=",
            "0nb3YssZB5P9AB7Rpd0JUXFpW/2FTZjXR88MzeC10GQ=");

    DevKeysGuard(Environment environment, JwtProperties jwt, MfaProperties mfa) {
        boolean devKeys = DEV_KEYS.contains(jwt.secret()) || DEV_KEYS.contains(mfa.encryptionKey());
        if (devKeys && !environment.matchesProfiles("dev")) {
            throw new IllegalStateException("A API está com as chaves de desenvolvimento fora do perfil dev. "
                    + "Gere chaves novas (openssl rand -base64 32) para JWT_SECRET e MFA_ENCRYPTION_KEY.");
        }
    }
}
