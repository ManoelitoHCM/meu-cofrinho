-- Etapa 23: planejador do casal (D-167 a D-169).

-- Convite: no máximo um por pessoa. Guarda só o hash do código, como os refresh tokens.
CREATE TABLE couple_invites (
    user_id    UUID        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    code_hash  VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL
);

-- Vínculo: duas linhas por casal, uma de cada lado. Cada pessoa guarda na sua linha o que escolheu compartilhar.
-- user_id e partner_id únicos: cada pessoa tem no máximo um parceiro.
-- Apagar a conta de um dos dois apaga as duas linhas (pelas duas chaves para users).
CREATE TABLE couple_links (
    user_id             UUID        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    partner_id          UUID        NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    share_monthly_total BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL,
    updated_at          TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_couple_links_not_self CHECK (user_id <> partner_id),
    CONSTRAINT uq_couple_links_pair UNIQUE (user_id, partner_id),
    -- Toda linha precisa da linha espelho (A→B exige B→A), conferido no fim da transação:
    -- o banco nunca guarda um vínculo de um lado só. Apagar uma linha apaga a outra.
    CONSTRAINT fk_couple_links_mirror FOREIGN KEY (partner_id, user_id)
        REFERENCES couple_links (user_id, partner_id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED
);
