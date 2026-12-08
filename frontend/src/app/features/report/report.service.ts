import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import { monthlyReportMonthly } from '../../core/api/generated/functions';
import { MonthlyReportResponse } from '../../core/api/generated/models';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly api = inject(Api);

  /** Fechamento de um mês ("2026-11"); sem mês, o que acabou (D-202). */
  monthly(month?: string): Promise<MonthlyReportResponse> {
    return this.api.invoke(monthlyReportMonthly, { month });
  }
}
