package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Data no formato "2027-07-15". */
public record TravelGoalRequest(
        @NotBlank @Size(max = 50) String name,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal targetAmount,
        @NotNull LocalDate travelDate) {
}
