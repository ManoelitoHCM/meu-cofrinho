CREATE TABLE purchases (
    id                UUID          PRIMARY KEY,
    user_id           UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Sem ON DELETE: cartão com compras não pode ser apagado.
    card_id           UUID          NOT NULL REFERENCES cards (id),
    -- Apagar a categoria deixa a compra sem categoria, em vez de apagar a compra.
    category_id       UUID                   REFERENCES categories (id) ON DELETE SET NULL,
    description       VARCHAR(100)  NOT NULL,
    total_amount      NUMERIC(12,2) NOT NULL CHECK (total_amount > 0),
    installment_count INTEGER       NOT NULL CHECK (installment_count BETWEEN 1 AND 24),
    purchase_date     DATE          NOT NULL,
    idempotency_key   VARCHAR(100),
    created_at        TIMESTAMPTZ   NOT NULL,
    updated_at        TIMESTAMPTZ   NOT NULL
);

CREATE INDEX ix_purchases_user_id_purchase_date ON purchases (user_id, purchase_date DESC);
CREATE INDEX ix_purchases_card_id ON purchases (card_id);
-- A mesma chave de idempotência não pode gerar duas compras do mesmo usuário.
CREATE UNIQUE INDEX ux_purchases_user_id_idempotency_key
    ON purchases (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

-- user_id e card_id repetidos aqui de propósito: a fatura soma parcelas por cartão e mês
-- sem precisar de JOIN com purchases.
CREATE TABLE installments (
    id              UUID          PRIMARY KEY,
    purchase_id     UUID          NOT NULL REFERENCES purchases (id) ON DELETE CASCADE,
    user_id         UUID          NOT NULL,
    card_id         UUID          NOT NULL,
    number          INTEGER       NOT NULL CHECK (number >= 1),
    amount          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    -- Mês da fatura em que a parcela cai, guardado como o dia 1 desse mês.
    statement_month DATE          NOT NULL CHECK (EXTRACT(DAY FROM statement_month) = 1),
    CONSTRAINT ux_installments_purchase_id_number UNIQUE (purchase_id, number)
);

CREATE INDEX ix_installments_card_id_statement_month ON installments (card_id, statement_month);
