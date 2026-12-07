-- Índices que faltavam (D-180).

-- A projeção e o planejamento somam as parcelas por usuário e mês de fatura. O índice que existia
-- começa pelo cartão, e sem ele o banco lia as parcelas de todos os usuários a cada chamada.
CREATE INDEX ix_installments_user_id_statement_month ON installments (user_id, statement_month);

-- Apagar uma categoria limpa a categoria das compras e das contas fixas (ON DELETE SET NULL).
-- Sem índice na coluna, o banco lia as duas tabelas inteiras para achá-las.
CREATE INDEX ix_purchases_category_id ON purchases (category_id);
CREATE INDEX ix_fixed_expenses_category_id ON fixed_expenses (category_id);
