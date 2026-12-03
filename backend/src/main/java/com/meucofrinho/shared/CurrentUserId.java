package com.meucofrinho.shared;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.security.core.annotation.AuthenticationPrincipal;

/**
 * Injeta o id do usuário logado num parâmetro de controller: {@code @CurrentUserId UUID userId}.
 * O id vem do "sub" do JWT, que o Spring Security já validou. Nunca aceite o id do usuário
 * pelo corpo ou pela URL: o cliente poderia mandar o id de outra pessoa.
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@AuthenticationPrincipal(expression = "T(java.util.UUID).fromString(subject)")
public @interface CurrentUserId {
}
