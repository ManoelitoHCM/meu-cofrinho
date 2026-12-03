CREATE TABLE cards (
    id             UUID          PRIMARY KEY,
    user_id        UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name           VARCHAR(50)   NOT NULL,
    brand          VARCHAR(20)   NOT NULL,
    credit_limit   NUMERIC(12,2) NOT NULL CHECK (credit_limit > 0),
    monthly_budget NUMERIC(12,2)          CHECK (monthly_budget > 0),
    closing_day    INTEGER       NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
    due_day        INTEGER       NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    created_at     TIMESTAMPTZ   NOT NULL,
    updated_at     TIMESTAMPTZ   NOT NULL
);

-- Toda consulta filtra por usuário, então o índice começa por user_id.
CREATE INDEX ix_cards_user_id ON cards (user_id);
