import { TestBed } from '@angular/core/testing';
import { ToastController } from '@ionic/angular';

import { ConnectionService } from './connection.service';

describe('ConnectionService', () => {
  let toast: { present: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let create: ReturnType<typeof vi.fn>;

  const flush = () => new Promise((resolve) => setTimeout(resolve));

  beforeEach(() => {
    toast = { present: vi.fn(), dismiss: vi.fn() };
    create = vi.fn().mockResolvedValue(toast);
    TestBed.configureTestingModule({ providers: [{ provide: ToastController, useValue: { create } }] });
    TestBed.inject(ConnectionService).watch();
  });

  it('should show a single warning while offline and hide it when the connection is back', async () => {
    // Dois eventos no mesmo instante, antes de o primeiro toast ficar pronto.
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('offline'));
    await flush();

    expect(create).toHaveBeenCalledTimes(1);
    expect(toast.present).toHaveBeenCalled();

    window.dispatchEvent(new Event('online'));
    await flush();
    expect(toast.dismiss).toHaveBeenCalled();
  });

  it('should warn again after going offline a second time', async () => {
    window.dispatchEvent(new Event('offline'));
    await flush();
    window.dispatchEvent(new Event('online'));
    await flush();
    window.dispatchEvent(new Event('offline'));
    await flush();

    expect(create).toHaveBeenCalledTimes(2);
  });
});
