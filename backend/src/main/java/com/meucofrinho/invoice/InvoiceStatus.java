package com.meucofrinho.invoice;

/**
 * CLOSED: já fechou (aguardando pagamento ou paga).
 * OPEN: a fatura que está recebendo as compras de hoje.
 * FUTURE: só tem parcelas de compras já feitas.
 */
public enum InvoiceStatus {
    CLOSED,
    OPEN,
    FUTURE
}
