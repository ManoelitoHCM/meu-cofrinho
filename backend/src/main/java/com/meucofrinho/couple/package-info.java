/**
 * Módulo do casal: convite por código, vínculo entre duas pessoas e o total do mês que cada uma
 * escolhe compartilhar. Nenhuma rota recebe o id do parceiro: ele sai sempre do vínculo de quem está
 * logado (D-167 a D-169). Pela CoupleQueries, o módulo travel sabe quem é o parceiro para as metas de
 * viagem divididas (D-190); fora isso, ninguém vê dado de outra conta.
 *
 * O acerto do mês (D-203) soma o que cada um gastou nas próprias categorias "do casal" e divide meio a
 * meio, ou pela renda quando os dois aceitam (D-204). A renda vem pela interface MonthlyIncome do shared,
 * que o planning implementa: o couple não pode depender do planning, que já depende dele pelo travel.
 */
package com.meucofrinho.couple;
