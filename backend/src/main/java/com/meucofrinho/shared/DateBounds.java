package com.meucofrinho.shared;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Limita anos aceitos em datas e meses de referência para impedir que anos extremos (como -999999
 * ou 99999999) causem erro 500 no PostgreSQL ou estouro de inteiro em cálculos.
 */
public final class DateBounds {

    public static final int MIN_YEAR = 1900;
    public static final int MAX_YEAR = 2200;

    private DateBounds() {
    }

    public static void requireValid(LocalDate date, String message) {
        if (date != null && !isValidYear(date.getYear())) {
            throw new BusinessRuleException(message);
        }
    }

    public static void requireValid(YearMonth month, String message) {
        if (month != null && !isValidYear(month.getYear())) {
            throw new BusinessRuleException(message);
        }
    }

    private static boolean isValidYear(int year) {
        return year >= MIN_YEAR && year <= MAX_YEAR;
    }
}
