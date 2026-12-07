/**
 * Módulo de compras, em Ports & Adapters (arquitetura hexagonal):
 *
 * <pre>
 * domain/        regras puras: parcelas, arredondamento, ciclo de fatura. Sem Spring, sem JPA.
 * application/   casos de uso (PurchaseService) e as portas de saída que eles precisam.
 * adapter/in/    quem chama a aplicação (controller REST, eventos do cartão, cópia dos dados).
 * adapter/out/   quem a aplicação chama (banco, módulos card e category).
 * </pre>
 *
 * A dependência aponta sempre para dentro: adapter -> application -> domain.
 */
package com.meucofrinho.purchase;
