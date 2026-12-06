package com.meucofrinho.shared;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/**
 * Limita o tamanho do texto em bytes (UTF-8), não em caracteres. O @Size conta caracteres,
 * mas letras acentuadas ocupam 2 bytes e emojis 4. Usado na senha: o bcrypt recusa mais de 72 bytes.
 */
@Documented
@Constraint(validatedBy = MaxUtf8BytesValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT })
@Retention(RetentionPolicy.RUNTIME)
public @interface MaxUtf8Bytes {

    int value();

    String message() default "é longo demais (letras acentuadas e emojis ocupam mais espaço)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
