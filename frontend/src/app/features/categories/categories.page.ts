import { Component, Injector, inject, resource } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
  RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add } from 'ionicons/icons';

import { CategoryResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { CategoryFormModal } from './category-form.modal';
import { CategoryService } from './category.service';

/** Lista de categorias (Perfil › Categorias). Mesmo padrão da tela de cartões. */
@Component({
  selector: 'app-categories',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      margin-inline-end: 16px;
      background: var(--dot);
    }
    .dot.none {
      border: 2px dashed var(--ion-color-medium);
      background: transparent;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/inicio/perfil" text="Perfil" />
        </ion-buttons>
        <ion-title>Categorias</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="open()" aria-label="Nova categoria">
            <ion-icon slot="icon-only" name="add" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (categories.isLoading() && !categories.hasValue()) {
        <ion-list inset>
          @for (i of [1, 2, 3]; track i) {
            <ion-item><ion-skeleton-text animated style="width: 60%" /></ion-item>
          }
        </ion-list>
      } @else if (categories.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="categories.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (categories.value()?.length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium">
            <p>Nenhuma categoria ainda. Crie algumas, como Mercado, Transporte e Lazer.</p>
          </ion-text>
          <ion-button (click)="open()">Criar categoria</ion-button>
        </div>
      } @else {
        <ion-list inset>
          @for (category of categories.value(); track category.id) {
            <ion-item button (click)="open(category)">
              <span slot="start" class="dot" [class.none]="!category.color" [style.--dot]="category.color"></span>
              <ion-label>{{ category.name }}</ion-label>
              @if (category.sharedWithCouple) {
                <ion-note slot="end">do casal</ion-note>
              }
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class CategoriesPage {
  private readonly service = inject(CategoryService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);

  protected readonly categories = resource({ loader: () => this.service.list() });

  constructor() {
    addIcons({ add });
  }

  protected errorMessage(): string {
    return problemMessage(this.categories.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.categories, this.injector);
    await event.target.complete();
  }

  protected async open(category?: CategoryResponse): Promise<void> {
    const modal = await this.modals.create({ component: CategoryFormModal, componentProps: { category } });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Categoria salva.' : 'Categoria apagada.');
      this.categories.reload();
    }
  }
}
