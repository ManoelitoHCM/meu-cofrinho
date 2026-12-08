import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';

import { LEGAL_NOTICE, LEGAL_NOTICE_SEEN_KEY, LegalNotice, LegalNoticeService, pendingNotice } from './legal-notice';

const notice: LegalNotice = {
  id: '2027-02-anuncios',
  document: 'privacy',
  effectiveAt: '1º de fevereiro de 2027',
  summary: 'O plano grátis passa a ter anúncios no Android.',
};

describe('pendingNotice', () => {
  it('should show a notice that was not seen yet', () => {
    expect(pendingNotice(notice, null)).toBe(notice);
    expect(pendingNotice(notice, '2026-12-antigo')).toBe(notice);
  });

  it('should not show a notice twice, nor when there is none', () => {
    expect(pendingNotice(notice, notice.id)).toBeNull();
    expect(pendingNotice(null, null)).toBeNull();
  });

  it('should have no notice while no change is planned', () => {
    expect(LEGAL_NOTICE).toBeNull();
  });
});

describe('LegalNoticeService', () => {
  let service: LegalNoticeService;
  let role: string;
  const create = vi.fn(async (options: { header: string; message: string }) => ({
    ...options,
    present: vi.fn(),
    onDidDismiss: async () => ({ role }),
  }));
  const navigateByUrl = vi.fn(async () => true);

  beforeEach(() => {
    localStorage.removeItem(LEGAL_NOTICE_SEEN_KEY);
    create.mockClear();
    navigateByUrl.mockClear();
    role = 'cancel';
    TestBed.configureTestingModule({
      providers: [
        { provide: AlertController, useValue: { create } },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
    service = TestBed.inject(LegalNoticeService);
    service.notice = notice;
  });

  it('should show the notice once per device', async () => {
    await service.showIfPending();
    await service.showIfPending();

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].header).toBe('A política de privacidade vai mudar');
    expect(create.mock.calls[0][0].message).toContain('A partir de 1º de fevereiro de 2027.');
    expect(localStorage.getItem(LEGAL_NOTICE_SEEN_KEY)).toBe(notice.id);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('should open the changed text when asked', async () => {
    role = 'read';
    service.notice = { ...notice, document: 'terms' };

    await service.showIfPending();

    expect(navigateByUrl).toHaveBeenCalledWith('/termos');
  });

  it('should do nothing without a notice', async () => {
    service.notice = null;

    await service.showIfPending();

    expect(create).not.toHaveBeenCalled();
  });
});
