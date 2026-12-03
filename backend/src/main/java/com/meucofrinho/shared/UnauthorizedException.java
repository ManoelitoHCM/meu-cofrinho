package com.meucofrinho.shared;

/** Credenciais ou token inválidos. Vira HTTP 401. */
public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException(String message) {
        super(message);
    }
}
