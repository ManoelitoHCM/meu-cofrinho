-- Etapa 21: renda e meta de guardar, para calcular a sobra de cada mês (D-160 a D-163).

CREATE TABLE incomes (
    id            UUID          PRIMARY KEY,
    user_id       UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name          VARCHAR(50)   NOT NULL,
    amount        NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    frequency     VARCHAR(10)   NOT NULL CHECK (frequency IN ('MONTHLY', 'YEARLY')),
    -- Só nas anuais (ex.: 13º salário em dezembro).
    payment_month INTEGER                CHECK (payment_month BETWEEN 1 AND 12),
    -- Meses guardados como o dia 1, como nas contas fixas. end_month vazio = sem data para acabar.
    start_month   DATE          NOT NULL CHECK (EXTRACT(DAY FROM start_month) = 1),
    end_month     DATE                   CHECK (EXTRACT(DAY FROM end_month) = 1),
    created_at    TIMESTAMPTZ   NOT NULL,
    updated_at    TIMESTAMPTZ   NOT NULL,
    CONSTRAINT ck_incomes_payment_month CHECK (
        (frequency = 'MONTHLY' AND payment_month IS NULL) OR (frequency = 'YEARLY' AND payment_month IS NOT NULL)),
    CONSTRAINT ck_incomes_period CHECK (end_month IS NULL OR end_month >= start_month)
);

CREATE INDEX ix_incomes_user_id ON incomes (user_id);

-- Uma meta por pessoa: a chave é o próprio usuário.
CREATE TABLE savings_goals (
    user_id    UUID          PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    mode       VARCHAR(10)   NOT NULL CHECK (mode IN ('AMOUNT', 'PERCENT')),
    -- Valor em reais (AMOUNT) ou porcentagem da renda do mês (PERCENT).
    goal_value NUMERIC(12,2) NOT NULL CHECK (goal_value > 0),
    updated_at TIMESTAMPTZ   NOT NULL,
    CONSTRAINT ck_savings_goals_percent CHECK (mode = 'AMOUNT' OR goal_value <= 100)
);
