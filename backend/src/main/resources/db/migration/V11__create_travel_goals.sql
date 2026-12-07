-- Etapa 22: metas de viagem e os aportes guardados para cada uma (D-164 a D-166).

CREATE TABLE travel_goals (
    id            UUID          PRIMARY KEY,
    user_id       UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name          VARCHAR(50)   NOT NULL,
    target_amount NUMERIC(12,2) NOT NULL CHECK (target_amount > 0),
    travel_date   DATE          NOT NULL,
    created_at    TIMESTAMPTZ   NOT NULL,
    updated_at    TIMESTAMPTZ   NOT NULL
);

CREATE INDEX ix_travel_goals_user_id ON travel_goals (user_id);

-- Apagar a meta (ou a conta, pela cascata acima) apaga os aportes dela.
CREATE TABLE travel_deposits (
    id           UUID          PRIMARY KEY,
    goal_id      UUID          NOT NULL REFERENCES travel_goals (id) ON DELETE CASCADE,
    amount       NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    deposit_date DATE          NOT NULL,
    created_at   TIMESTAMPTZ   NOT NULL
);

CREATE INDEX ix_travel_deposits_goal_id ON travel_deposits (goal_id);
