package com.meucofrinho.shared;

/** Os dados chegaram válidos, mas violam uma regra do domínio (ex.: parcelas acima do permitido). Vira HTTP 422. */
public class BusinessRuleException extends RuntimeException {

    public BusinessRuleException(String message) {
        super(message);
    }
}
