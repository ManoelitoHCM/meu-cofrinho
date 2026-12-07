package com.meucofrinho.planning;

/**
 * Como a renda é informada. Só NET já vem pronto; nos outros, o valor é o salário bruto mensal de CLT
 * e o app calcula o que entra (D-170, D-172).
 */
public enum IncomeType {
    /** O que cai na conta: PJ, autônomo, aluguel, ou CLT que já sabe o líquido. */
    NET,
    /** Salário bruto do mês, menos INSS e IR. Só renda mensal. */
    GROSS_SALARY,
    /** 1ª parcela do 13º: metade do salário, sem desconto (até 30 de novembro). */
    THIRTEENTH_FIRST,
    /** 2ª parcela do 13º: a outra metade, menos o INSS e o IR do 13º inteiro (até 20 de dezembro). */
    THIRTEENTH_SECOND,
    /** 13º numa parcela só, menos INSS e IR. */
    THIRTEENTH_SINGLE,
    /** Férias: o que entra a mais no mês (terço de férias e abono dos dias vendidos). */
    VACATION;

    /** 13º e férias entram uma vez por ano. */
    boolean isYearlyOnly() {
        return this != NET && this != GROSS_SALARY;
    }
}
