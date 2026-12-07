package com.meucofrinho.planning;

import java.math.BigDecimal;

record SavingsGoalResponse(SavingsGoalMode mode, BigDecimal value) {

    static SavingsGoalResponse from(SavingsGoal goal) {
        return new SavingsGoalResponse(goal.getMode(), goal.getValue());
    }
}
