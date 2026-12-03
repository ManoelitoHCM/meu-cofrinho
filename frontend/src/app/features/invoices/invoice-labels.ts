import { InvoiceResponse } from '../../core/api/generated/models';

export const INVOICE_STATUS: Record<InvoiceResponse['status'], { label: string; color: string }> = {
  OPEN: { label: 'Aberta', color: 'primary' },
  CLOSED: { label: 'Fechada', color: 'warning' },
  FUTURE: { label: 'Futura', color: 'medium' },
};

