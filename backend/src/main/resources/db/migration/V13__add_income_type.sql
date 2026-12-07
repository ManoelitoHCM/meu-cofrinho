-- Renda a partir do salário bruto de CLT: salário do mês, 13º e férias (D-170, D-172).
-- O valor (amount) passa a ser o salário bruto mensal nesses tipos; as rendas que já existem continuam líquidas.

ALTER TABLE incomes
    ADD COLUMN income_type VARCHAR(20) NOT NULL DEFAULT 'NET'
        CHECK (income_type IN ('NET', 'GROSS_SALARY', 'THIRTEENTH_FIRST', 'THIRTEENTH_SECOND',
                               'THIRTEENTH_SINGLE', 'VACATION')),
    -- Só nas férias: dias de descanso e dias vendidos (abono pecuniário).
    ADD COLUMN vacation_days      INTEGER CHECK (vacation_days BETWEEN 5 AND 30),
    ADD COLUMN sold_vacation_days INTEGER CHECK (sold_vacation_days BETWEEN 0 AND 10);

-- Salário bruto é mensal; 13º e férias são anuais (no mês em que entram).
ALTER TABLE incomes
    ADD CONSTRAINT ck_incomes_type_frequency CHECK (
        income_type = 'NET'
        OR (income_type = 'GROSS_SALARY' AND frequency = 'MONTHLY')
        OR (income_type NOT IN ('NET', 'GROSS_SALARY') AND frequency = 'YEARLY'));

ALTER TABLE incomes
    ADD CONSTRAINT ck_incomes_vacation_days CHECK (
        (income_type = 'VACATION' AND vacation_days IS NOT NULL AND sold_vacation_days IS NOT NULL
            AND vacation_days + sold_vacation_days <= 30)
        OR (income_type <> 'VACATION' AND vacation_days IS NULL AND sold_vacation_days IS NULL));
