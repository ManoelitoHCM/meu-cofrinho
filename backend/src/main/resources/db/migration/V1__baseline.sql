-- Primeira migração: só marca o início do histórico do Flyway.
-- As tabelas de verdade chegam a partir da V2 (usuário, cartão, compra...).
COMMENT ON SCHEMA public IS 'Meu Cofrinho';
