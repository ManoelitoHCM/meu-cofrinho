package com.meucofrinho.shared;

/** Ordenação por um campo que a listagem não aceita (lista de campos no controller). Vira HTTP 400. */
public class InvalidSortException extends RuntimeException {

    private final String property;

    public InvalidSortException(String property) {
        super("Não é possível ordenar por '" + property + "'.");
        this.property = property;
    }

    public String getProperty() {
        return property;
    }
}
