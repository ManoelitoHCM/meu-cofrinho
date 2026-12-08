-- Recuperação de senha (D-206).

-- Link de uso único para criar uma senha nova. Guarda só o hash (SHA-256) do token: quem lê o banco
-- não consegue montar o link. Vale 30 minutos; pedir outro apaga o anterior; usar apaga todos.
CREATE TABLE password_reset_tokens (
    id         UUID PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64)  NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL
);

CREATE INDEX ix_password_reset_tokens_user_id ON password_reset_tokens (user_id);
