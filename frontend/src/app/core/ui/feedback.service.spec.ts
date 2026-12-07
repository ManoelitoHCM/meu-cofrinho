import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AlertController, ToastController } from '@ionic/angular';

import { FeedbackService } from './feedback.service';

describe('FeedbackService.run', () => {
  let feedback: FeedbackService;
  const createToast = vi.fn(async (options: { message: string }) => ({
    ...options,
    present: vi.fn(),
  }));

  beforeEach(() => {
    createToast.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: ToastController, useValue: { create: createToast } },
        { provide: AlertController, useValue: {} },
      ],
    });
    feedback = TestBed.inject(FeedbackService);
  });

  it('should keep the screen busy while the action runs', async () => {
    const busy = signal(false);
    let busyDuringAction = false;

    await feedback.run(busy, async () => {
      busyDuringAction = busy();
    });

    expect(busyDuringAction).toBe(true);
    expect(busy()).toBe(false);
    expect(createToast).not.toHaveBeenCalled();
  });

  it('should show the API message and release the screen when the action fails', async () => {
    const busy = signal(false);
    const error = new HttpErrorResponse({
      status: 422,
      error: { detail: 'Cartão não encontrado.' },
    });

    await feedback.run(busy, () => Promise.reject(error));

    expect(busy()).toBe(false);
    expect(createToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Cartão não encontrado.' }),
    );
  });
});
