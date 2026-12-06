-- Verificação em duas etapas (TOTP). Uma linha por usuário que começou a ativar.
-- secret_encrypted: segredo cifrado com AES-GCM (a chave fica fora do banco, em MFA_ENCRYPTION_KEY).
-- enabled_at nulo: a pessoa gerou o segredo, mas ainda não confirmou com um código.
-- last_used_step: último passo de 30 s aceito; impede usar o mesmo código duas vezes.
CREATE TABLE mfa_settings (
    user_id          UUID         PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    secret_encrypted VARCHAR(200) NOT NULL,
    enabled_at       TIMESTAMPTZ,
    last_used_step   BIGINT,
    created_at       TIMESTAMPTZ  NOT NULL
);

-- Códigos de recuperação, para quem perdeu o celular. Só o hash SHA-256; cada um vale uma vez.
CREATE TABLE mfa_recovery_codes (
    id         UUID        PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash  VARCHAR(64) NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_mfa_recovery_codes_user_id ON mfa_recovery_codes (user_id);
