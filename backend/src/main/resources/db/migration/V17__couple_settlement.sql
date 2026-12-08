-- Acerto de contas do casal (D-203, D-204).

-- Categorias que a pessoa divide com o parceiro (mercado, casa, contas). O total gasto nelas no mês
-- aparece para o parceiro no acerto; o que é de cada compra, não. Começa desligado.
ALTER TABLE categories ADD COLUMN shared_with_couple BOOLEAN NOT NULL DEFAULT FALSE;

-- A pessoa aceita dividir pela renda. Só vale quando os dois aceitam: a porcentagem, junto com a
-- própria renda, deixa o outro calcular a renda de quem aceitou. Começa desligado (meio a meio).
ALTER TABLE couple_links ADD COLUMN share_income_ratio BOOLEAN NOT NULL DEFAULT FALSE;
