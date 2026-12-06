package com.meucofrinho.auth;

/**
 * E-mail e senha conferem, mas a conta tem verificação em duas etapas e o login veio sem código.
 * O AuthController transforma em 401 com o type {@link AuthController#MFA_REQUIRED_TYPE}.
 */
class MfaRequiredException extends RuntimeException {

    MfaRequiredException() {
        super("Digite o código do seu app autenticador.");
    }
}
