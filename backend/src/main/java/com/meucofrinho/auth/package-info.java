/**
 * Módulo de autenticação: configuração do Spring Security, emissão de JWT (access token),
 * ciclo de vida dos refresh tokens, verificação em duas etapas (MFA), limites de tentativas
 * e exclusão da conta. Depende de user e de category (cria as categorias sugeridas marcadas
 * no cadastro); nenhum dos dois depende dele.
 */
package com.meucofrinho.auth;
