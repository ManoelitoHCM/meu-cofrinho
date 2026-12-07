-- Meta de viagem do casal (D-190, D-191).

-- Com quem a meta está dividida. Só vale enquanto os dois continuam vinculados (couple_links): quem
-- desfaz o casal deixa de ver a meta, e um parceiro novo nunca herda a meta dividida com outra pessoa.
-- Excluir a conta do parceiro tira a divisão; a meta continua de quem a criou.
ALTER TABLE travel_goals
    ADD COLUMN shared_with UUID REFERENCES users (id) ON DELETE SET NULL,
    ADD CONSTRAINT ck_travel_goals_not_shared_with_owner CHECK (shared_with <> user_id);

CREATE INDEX ix_travel_goals_shared_with ON travel_goals (shared_with);

-- Quem guardou cada aporte. Os que já existem são de quem criou a meta, a única pessoa que via a meta até aqui.
-- Excluir a conta apaga os aportes que a pessoa fez, também nas metas do parceiro.
ALTER TABLE travel_deposits ADD COLUMN user_id UUID REFERENCES users (id) ON DELETE CASCADE;

UPDATE travel_deposits d
SET user_id = g.user_id
FROM travel_goals g
WHERE g.id = d.goal_id;

ALTER TABLE travel_deposits ALTER COLUMN user_id SET NOT NULL;

CREATE INDEX ix_travel_deposits_user_id ON travel_deposits (user_id);
