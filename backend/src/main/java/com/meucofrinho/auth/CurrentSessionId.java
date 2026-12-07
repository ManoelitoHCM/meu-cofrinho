package com.meucofrinho.auth;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.security.core.annotation.AuthenticationPrincipal;

/**
 * Injeta a sessão de quem fez o pedido (o "sid" do access token), como texto.
 * Vem null em access token emitido antes de a API ter sessões (D-174): ele vence em até 15 minutos.
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@AuthenticationPrincipal(expression = "getClaimAsString('" + TokenService.SESSION_CLAIM + "')")
@interface CurrentSessionId {
}
