import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { CategoryResponse } from '../../core/api/generated/models';
import { FeedbackService } from '../../core/ui/feedback.service';
import { CATEGORY_COLORS } from './category-colors';
import { CategoryService } from './category.service';

/** Criação e edição de categoria. Fecha com role 'saved' ou 'deleted', como o formulário de cartão. */
@Component({
  selector: 'app-category-form',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonFooter,
    IonSpinner,
    IonText,
    IonToggle,
  ],
  styles: `
    .label {
      margin: 24px 0 8px;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .swatch {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 2px solid transparent;
      outline: none;
      cursor: pointer;
      background: var(--swatch);
    }
    .swatch.none {
      background: transparent;
      border: 2px dashed var(--ion-color-medium);
    }
    .couple {
      margin-top: 24px;
    }
    .couple-hint {
      margin: 4px 0 0;
      font-size: 0.8rem;
    }
    .swatch[aria-pressed='true'] {
      box-shadow:
        0 0 0 3px var(--ion-background-color, #fff),
        0 0 0 5px var(--ion-color-dark);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>{{ category() ? 'Editar categoria' : 'Nova categoria' }}</ion-title>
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
          placeholder="Ex.: Mercado"
          [maxlength]="50"
          errorText="Informe o nome da categoria."
        />
        <div class="couple">
          <ion-toggle formControlName="sharedWithCouple" justify="space-between">Do casal</ion-toggle>
          <ion-text color="medium">
            <p class="couple-hint">
              Para gastos divididos, como mercado e casa. O total do mês nesta categoria entra no acerto do casal
              (Planejar › Casal), e quem está vinculado a você vê esse total. As compras, não.
            </p>
          </ion-text>
        </div>
        <button type="submit" hidden></button>
      </form>

      <p class="label" id="color-label">Cor</p>
      <div class="swatches" role="group" aria-labelledby="color-label">
        <button
          type="button"
          class="swatch none"
          aria-label="Sem cor"
          [attr.aria-pressed]="form.controls.color.value === null"
          (click)="form.controls.color.setValue(null)"
        ></button>
        @for (color of colors; track color) {
          <button
            type="button"
            class="swatch"
            [style.--swatch]="color"
            [attr.aria-label]="'Cor ' + color"
            [attr.aria-pressed]="form.controls.color.value === color"
            (click)="form.controls.color.setValue(color)"
          ></button>
        }
      </div>
    </ion-content>

    @if (category()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar categoria
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class CategoryFormModal implements OnInit {
  readonly category = input<CategoryResponse>();

  private readonly categories = inject(CategoryService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly colors = CATEGORY_COLORS;
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    color: this.fb.control<string | null>(CATEGORY_COLORS[0]),
    sharedWithCouple: [false],
  });

  ngOnInit(): void {
    const category = this.category();
    if (category) {
      this.form.setValue({
        name: category.name,
        color: category.color ?? null,
        sharedWithCouple: category.sharedWithCouple,
      });
    }
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, color, sharedWithCouple } = this.form.getRawValue();
    const request = { name: name.trim(), color: color ?? undefined, sharedWithCouple };
    const category = this.category();
    await this.feedback.run(this.busy, async () => {
      const saved = category
        ? await this.categories.update(category.id, request)
        : await this.categories.create(request);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const category = this.category()!;
    const confirmed = await this.feedback.confirm({
      header: 'Apagar categoria?',
      message: `As compras e contas fixas de "${category.name}" continuam lá, só ficam sem categoria.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.feedback.run(this.busy, async () => {
        await this.categories.delete(category.id);
        await this.modalController.dismiss(category, 'deleted');
      });
    }
  }
}
