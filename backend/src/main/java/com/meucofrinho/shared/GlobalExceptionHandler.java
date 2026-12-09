package com.meucofrinho.shared;

import java.util.LinkedHashMap;
import java.util.Map;

import org.hibernate.exception.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.validation.FieldError;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Converte exceções em respostas no formato ProblemDetail (RFC 9457).
 * Web e mobile recebem todo erro com o mesmo formato: type, title, status, detail.
 *
 * Estender ResponseEntityExceptionHandler já cobre os erros do próprio Spring MVC
 * (JSON malformado, método HTTP errado, etc.) no mesmo formato.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final HttpStatusCode UNPROCESSABLE = HttpStatusCode.valueOf(422);

    @ExceptionHandler(ResourceNotFoundException.class)
    ProblemDetail handleNotFound(ResourceNotFoundException ex) {
        return problem(HttpStatus.NOT_FOUND, "Recurso não encontrado", ex.getMessage());
    }

    @ExceptionHandler(UnauthorizedException.class)
    ProblemDetail handleUnauthorized(UnauthorizedException ex) {
        return problem(HttpStatus.UNAUTHORIZED, "Não autorizado", ex.getMessage());
    }

    @ExceptionHandler(ForbiddenException.class)
    ProblemDetail handleForbidden(ForbiddenException ex) {
        return problem(HttpStatus.FORBIDDEN, "Não permitido", ex.getMessage());
    }

    @ExceptionHandler(TooManyRequestsException.class)
    ProblemDetail handleTooManyRequests(TooManyRequestsException ex) {
        return problem(HttpStatus.TOO_MANY_REQUESTS, "Muitas tentativas", ex.getMessage());
    }

    @ExceptionHandler(ConflictException.class)
    ProblemDetail handleConflict(ConflictException ex) {
        return problem(HttpStatus.CONFLICT, "Conflito", ex.getMessage());
    }

    @ExceptionHandler(BusinessRuleException.class)
    ProblemDetail handleBusinessRule(BusinessRuleException ex) {
        return problem(UNPROCESSABLE, "Regra de negócio violada", ex.getMessage());
    }

    /** Falha de Bean Validation no corpo da requisição: devolve qual campo falhou e por quê. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {

        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        return validationProblem(errors);
    }

    /**
     * Quando o método do controller tem validação também fora do corpo (ex.: @Size num header),
     * o Spring valida o método inteiro e lança esta exceção, inclusive para os erros do corpo.
     * A resposta precisa ter o mesmo formato da validação comum.
     */
    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {

        Map<String, String> errors = new LinkedHashMap<>();
        for (ParameterValidationResult result : ex.getParameterValidationResults()) {
            if (result instanceof ParameterErrors bodyErrors) {
                for (FieldError error : bodyErrors.getFieldErrors()) {
                    errors.putIfAbsent(error.getField(), error.getDefaultMessage());
                }
            } else {
                String parameter = result.getMethodParameter().getParameterName();
                for (MessageSourceResolvable error : result.getResolvableErrors()) {
                    errors.putIfAbsent(parameter, error.getDefaultMessage());
                }
            }
        }
        return validationProblem(errors);
    }

    private static ResponseEntity<Object> validationProblem(Map<String, String> errors) {
        ProblemDetail body = problem(HttpStatus.BAD_REQUEST, "Dados inválidos", "Um ou mais campos são inválidos.");
        body.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(body);
    }

    /** Ordenação por um campo que não existe (ex.: ?sort=senha). */
    @ExceptionHandler(PropertyReferenceException.class)
    ProblemDetail handleInvalidSort(PropertyReferenceException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Ordenação inválida",
                "Não é possível ordenar por '" + ex.getPropertyName() + "'.");
    }

    /** Campo que existe, mas que a listagem não deixa usar na ordenação (ex.: ?sort=userId). */
    @ExceptionHandler(InvalidSortException.class)
    ProblemDetail handleNotAllowedSort(InvalidSortException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Ordenação inválida", ex.getMessage());
    }

    /**
     * O Spring Data às vezes embrulha o erro de ordenação nesta exceção. Um sort com caracteres
     * fora de nome de campo (ex.: ?sort=name;DROP TABLE cards) chega aqui sem causa, só com a mensagem
     * "Sort expression ...". Não há injeção (o Spring Data recusa antes de montar o SQL), mas sem este
     * tratamento a resposta era 500. Achado pelo SecurityAttacksIntegrationTest.
     */
    @ExceptionHandler(InvalidDataAccessApiUsageException.class)
    ProblemDetail handleInvalidDataAccess(InvalidDataAccessApiUsageException ex) {
        if (ex.getCause() instanceof PropertyReferenceException cause) {
            return handleInvalidSort(cause);
        }
        if (ex.getMessage() != null && ex.getMessage().startsWith("Sort expression")) {
            return problem(HttpStatus.BAD_REQUEST, "Ordenação inválida", "Não é possível ordenar por esse campo.");
        }
        // ?page=2147483647: a posição passa do maior número inteiro (D-231).
        if (ex.getMessage() != null && ex.getMessage().startsWith("Page offset")) {
            return problem(HttpStatus.BAD_REQUEST, "Página inválida", "Essa página não existe.");
        }
        return handleUnexpected(ex);
    }

    /**
     * Gravação que aponta para um usuário que não existe mais: a conta foi excluída, mas o access token
     * dela ainda vale por até 15 minutos. O banco barra (chave estrangeira para users) e a resposta é
     * 401, como sessão vencida, em vez de 500 (D-175). As outras violações seguem como erro inesperado.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail handleDataIntegrity(DataIntegrityViolationException ex) {
        if (violatesUserForeignKey(ex)) {
            return problem(HttpStatus.UNAUTHORIZED, "Não autorizado", "Sessão inválida. Faça login novamente.");
        }
        return handleUnexpected(ex);
    }

    /** As chaves estrangeiras para users se chamam <tabela>_user_id_fkey (o padrão do PostgreSQL). */
    private static boolean violatesUserForeignKey(Throwable ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation && violation.getConstraintName() != null
                    && violation.getConstraintName().endsWith("_user_id_fkey")) {
                return true;
            }
        }
        return false;
    }

    /** Qualquer erro não previsto: registra no log e não vaza detalhes internos para o cliente. */
    @ExceptionHandler(Exception.class)
    ProblemDetail handleUnexpected(Exception ex) {
        log.error("Unexpected error", ex);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno", "Ocorreu um erro inesperado. Tente novamente.");
    }

    private static ProblemDetail problem(HttpStatusCode status, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        return problem;
    }
}
