package com.meucofrinho.shared;

/** Algo pedido pelo id não existe, ou não pertence ao usuário logado. Vira HTTP 404. */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
