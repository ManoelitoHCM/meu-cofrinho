CREATE TABLE categories (
    id         UUID        PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name       VARCHAR(50) NOT NULL,
    color      VARCHAR(7),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Um usuário não tem duas categorias com o mesmo nome, ignorando maiúsculas ("Mercado" = "mercado").
CREATE UNIQUE INDEX ux_categories_user_id_name ON categories (user_id, LOWER(name));
