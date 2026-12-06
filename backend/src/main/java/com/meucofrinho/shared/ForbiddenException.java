package com.meucofrinho.shared;

/**
 * Pessoa logada, mas sem permissão para a ação (ex.: senha errada ao confirmar a exclusão da conta).
 * Vira HTTP 403. Não usamos 401 aqui: o front trata 401 como sessão vencida e tentaria renovar o token.
 */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
