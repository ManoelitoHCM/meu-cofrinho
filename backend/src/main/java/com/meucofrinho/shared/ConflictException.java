package com.meucofrinho.shared;

/** A operação conflita com o estado atual (ex.: e-mail já cadastrado). Vira HTTP 409. */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
