package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Linha do resultado da consulta agregada; o JPQL monta direto pelo construtor (por isso público). */
public record MonthlyTotalRow(UUID cardId, LocalDate statementMonth, BigDecimal total) {
}
