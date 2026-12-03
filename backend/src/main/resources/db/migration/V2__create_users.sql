CREATE TABLE users (
    id            UUID         PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL
);

-- O e-mail é gravado sempre em minúsculas, então um índice único simples basta.
CREATE UNIQUE INDEX ux_users_email ON users (email);
