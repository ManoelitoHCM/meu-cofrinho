package com.meucofrinho.shared;

/** Excesso de tentativas num intervalo curto (ex.: login). Vira HTTP 429. */
public class TooManyRequestsException extends RuntimeException {

    public TooManyRequestsException(String message) {
        super(message);
    }
}
