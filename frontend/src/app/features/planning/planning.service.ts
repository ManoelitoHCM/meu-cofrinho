import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  planningDeleteSavingsGoal,
  planningSaveSavingsGoal,
  planningSummary,
} from '../../core/api/generated/functions';
import { PlanningResponse, SavingsGoalRequest, SavingsGoalResponse } from '../../core/api/generated/models';

@Injectable({ providedIn: 'root' })
export class PlanningService {
  private readonly api = inject(Api);

  /** Renda, gastos, meta e sobra de cada mês, do mês atual em diante. */
  summary(months = 12): Promise<PlanningResponse> {
    return this.api.invoke(planningSummary, { months });
  }

  saveGoal(goal: SavingsGoalRequest): Promise<SavingsGoalResponse> {
    return this.api.invoke(planningSaveSavingsGoal, { body: goal });
  }

  deleteGoal(): Promise<void> {
    return this.api.invoke(planningDeleteSavingsGoal);
  }
}
