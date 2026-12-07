-- O cartão deixa de guardar o dia do fechamento e passa a guardar quantos dias antes do vencimento
-- a fatura fecha, como os bancos fazem (D-156). O dia do fechamento passa a variar com o tamanho do mês.

-- 1. Converte o dia do fechamento em "dias antes do vencimento", tomando um mês de 30 dias como
--    referência (ex.: fecha dia 28, vence dia 5 → 7 dias). Vale conferir cada cartão no app depois.
ALTER TABLE cards ADD COLUMN closing_days_before_due INTEGER;

UPDATE cards
SET closing_days_before_due = LEAST(15, GREATEST(1,
        CASE WHEN due_day > closing_day THEN due_day - closing_day
             ELSE due_day + 30 - closing_day
        END));

ALTER TABLE cards
    ALTER COLUMN closing_days_before_due SET NOT NULL,
    ADD CONSTRAINT ck_cards_closing_days_before_due CHECK (closing_days_before_due BETWEEN 1 AND 15),
    DROP COLUMN closing_day;

-- 2. Recalcula em que fatura cai cada parcela já lançada, com a regra nova. As funções repetem o
--    BillingCycle e ficam só nesta sessão (pg_temp): a migration não depende do código Java, que muda.

-- Dia do mês, limitado ao último dia (vencimento dia 31 em fevereiro cai no dia 28 ou 29).
CREATE FUNCTION pg_temp.day_in(month DATE, day INTEGER) RETURNS DATE
LANGUAGE sql IMMUTABLE AS $$
    SELECT month + (LEAST(day, EXTRACT(DAY FROM (month + INTERVAL '1 month' - INTERVAL '1 day'))::INTEGER) - 1)
$$;

-- Fechamento que cai no mês: N dias antes do vencimento do mês ou, se cair no mês anterior,
-- N dias antes do vencimento do mês seguinte.
CREATE FUNCTION pg_temp.closing_date(month DATE, due_day INTEGER, days_before INTEGER) RETURNS DATE
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN date_trunc('month', (pg_temp.day_in(month, due_day) - days_before)::TIMESTAMP)::DATE = month
            THEN pg_temp.day_in(month, due_day) - days_before
        ELSE pg_temp.day_in((month + INTERVAL '1 month')::DATE, due_day) - days_before
    END
$$;

-- Fatura (dia 1 do mês) em que entra uma compra feita na data: antes do fechamento, a do mês; a partir
-- dele, a do mês seguinte.
CREATE FUNCTION pg_temp.statement_month(purchase_date DATE, due_day INTEGER, days_before INTEGER) RETURNS DATE
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN purchase_date < pg_temp.closing_date(date_trunc('month', purchase_date::TIMESTAMP)::DATE, due_day, days_before)
            THEN date_trunc('month', purchase_date::TIMESTAMP)::DATE
        ELSE (date_trunc('month', purchase_date::TIMESTAMP) + INTERVAL '1 month')::DATE
    END
$$;

UPDATE installments i
SET statement_month = (pg_temp.statement_month(p.purchase_date, c.due_day, c.closing_days_before_due)
                       + make_interval(months => i.number - 1))::DATE
FROM purchases p
JOIN cards c ON c.id = p.card_id
WHERE p.id = i.purchase_id;
