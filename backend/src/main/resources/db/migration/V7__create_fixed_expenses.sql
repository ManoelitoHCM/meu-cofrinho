CREATE TABLE fixed_expenses (
    id          UUID          PRIMARY KEY,
    user_id     UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name        VARCHAR(50)   NOT NULL,
    amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    due_day     INTEGER       NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    frequency   VARCHAR(10)   NOT NULL CHECK (frequency IN ('MONTHLY', 'YEARLY')),
    -- Só nas anuais (ex.: IPTU em fevereiro).
    due_month   INTEGER                CHECK (due_month BETWEEN 1 AND 12),
    -- Meses guardados como o dia 1. end_month vazio = sem data para acabar.
    start_month DATE          NOT NULL CHECK (EXTRACT(DAY FROM start_month) = 1),
    end_month   DATE                   CHECK (EXTRACT(DAY FROM end_month) = 1),
    -- Vazio = paga fora do cartão (boleto, débito, Pix). Cartão com conta vinculada não pode ser apagado.
    card_id     UUID                   REFERENCES cards (id),
    category_id UUID                   REFERENCES categories (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ   NOT NULL,
    updated_at  TIMESTAMPTZ   NOT NULL,
    CONSTRAINT ck_fixed_expenses_due_month CHECK (
        (frequency = 'MONTHLY' AND due_month IS NULL) OR (frequency = 'YEARLY' AND due_month IS NOT NULL)),
    CONSTRAINT ck_fixed_expenses_period CHECK (end_month IS NULL OR end_month >= start_month)
);

CREATE INDEX ix_fixed_expenses_user_id ON fixed_expenses (user_id);
CREATE INDEX ix_fixed_expenses_card_id ON fixed_expenses (card_id);
