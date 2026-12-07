import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { FeedbackService } from '../../core/ui/feedback.service';
import { AccountService } from './account.service';

/** Troca do nome. Fecha com role 'saved' e a pessoa atualizada (UserResponse). */
@Component({
  selector: 'app-name-form',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSpinner,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>Nome</ion-title>
        <ion-buttons slot="end">
          <ion-button strong (click)="save()" [disabled]="busy()">
            @if (busy()) {
              <ion-spinner name="crescent" />
            } @else {
              Salvar
            }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <form [formGroup]="form" (ngSubmit)="save()">
        <ion-input
          formControlName="name"
          label="Nome"
          labelPlacement="stacked"
          fill="outline"
          autocomplete="name"
          [maxlength]="100"
          errorText="Informe seu nome."
        />
        <button type="submit" hidden></button>
      </form>
    </ion-content>
  `,
})
export class NameFormModal implements OnInit {
  readonly currentName = input.required<string>();

  private readonly accounts = inject(AccountService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly busy = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    // pattern: pelo menos uma letra que não seja espaço (a API recusa nome em branco).
    name: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
  });

  ngOnInit(): void {
    this.form.setValue({ name: this.currentName() });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const name = this.form.controls.name.value.trim();
    await this.feedback.run(this.busy, async () => {
      await this.modalController.dismiss(await this.accounts.changeName(name), 'saved');
    });
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }
}
