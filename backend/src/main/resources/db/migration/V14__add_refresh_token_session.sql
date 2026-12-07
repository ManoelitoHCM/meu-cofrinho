-- Cada login abre uma sessão. As renovações trocam o refresh token, mas continuam na mesma sessão,
-- e o access token leva o id dela ("sid"). Assim dá para encerrar as outras sessões e manter a atual (D-174).
ALTER TABLE refresh_tokens ADD COLUMN session_id UUID;

-- Os tokens que já existem viram, cada um, uma sessão própria.
UPDATE refresh_tokens SET session_id = id;

ALTER TABLE refresh_tokens ALTER COLUMN session_id SET NOT NULL;
