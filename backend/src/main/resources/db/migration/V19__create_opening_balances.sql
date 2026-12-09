-- Saldo inicial da conta, para estimar o saldo no fim de cada mês (D-233).

-- Um saldo por pessoa: a chave é o próprio usuário, como na meta de guardar.
CREATE TABLE opening_balances (
    user_id       UUID          PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    -- Pode ser negativo: conta no cheque especial.
    amount        NUMERIC(12,2) NOT NULL,
    -- O saldo vale para o começo deste mês (dia 1, como nos outros meses do banco).
    balance_month DATE          NOT NULL CHECK (EXTRACT(DAY FROM balance_month) = 1),
    updated_at    TIMESTAMPTZ   NOT NULL
);
