import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  airplaneOutline,
  checkmark,
  documentTextOutline,
  helpCircleOutline,
  lockClosedOutline,
  logOutOutline,
  peopleOutline,
  pricetagsOutline,
  repeatOutline,
  shieldCheckmarkOutline,
  trendingUpOutline,
  walletOutline,
} from 'ionicons/icons';

import { AuthService } from '../../core/auth/auth.service';
import { CONTACT_EMAIL } from '../../core/contact';
import { ACCENTS, ThemeService } from '../../core/ui/theme.service';

@Component({
  selector: 'app-more',
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonIcon],
  styles: `
    .appearance {
      width: 100%;
      padding: 12px 0 16px;
    }
    .appearance h2 {
      margin: 0 0 12px;
      font-size: 1rem;
    }
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      /* Espaço para o anel da cor escolhida (5px), que senão é cortado pela borda do item. */
      padding: 5px;
    }
    .swatch {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: var(--swatch);
      color: #fff;
      font-size: 22px;
      cursor: pointer;
    }
    /* Anel em volta da cor escolhida, com um respiro da cor do fundo. */
    .swatch.selected {
      box-shadow:
        0 0 0 3px var(--app-surface),
        0 0 0 5px var(--swatch);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Mais</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-list inset>
        @if (auth.user(); as user) {
          <ion-item>
            <ion-label>
              <h2>{{ user.name }}</h2>
              <p>{{ user.email }}</p>
            </ion-label>
          </ion-item>
        }
      </ion-list>

      <ion-list inset>
        <ion-item button routerLink="/mais/planejamento">
          <ion-icon slot="start" name="wallet-outline" color="primary" aria-hidden="true" />
          <ion-label>
            Planejamento
            <p>Renda, meta de guardar e sobra do mês</p>
          </ion-label>
        </ion-item>
        <ion-item button routerLink="/mais/simulador">
          <ion-icon slot="start" name="trending-up-outline" color="primary" aria-hidden="true" />
          <ion-label>Simulador de investimento</ion-label>
        </ion-item>
        <ion-item button routerLink="/mais/viagens">
          <ion-icon slot="start" name="airplane-outline" color="primary" aria-hidden="true" />
          <ion-label>
            Metas de viagem
            <p>Quanto guardar por mês até a viagem</p>
          </ion-label>
        </ion-item>
        <ion-item button routerLink="/mais/casal">
          <ion-icon slot="start" name="people-outline" color="primary" aria-hidden="true" />
          <ion-label>
            Casal
            <p>O total do mês dos dois, se cada um quiser mostrar</p>
          </ion-label>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-item button routerLink="/mais/contas-fixas">
          <ion-icon slot="start" name="repeat-outline" color="primary" aria-hidden="true" />
          <ion-label>Contas fixas</ion-label>
        </ion-item>
        <ion-item button routerLink="/mais/categorias">
          <ion-icon slot="start" name="pricetags-outline" color="primary" aria-hidden="true" />
          <ion-label>Categorias</ion-label>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-item lines="none">
          <div class="appearance">
            <h2>Cor do app</h2>
            <div class="swatches" role="radiogroup" aria-label="Cor do app">
              @for (accent of accents; track accent.id) {
                <button
                  type="button"
                  class="swatch"
                  role="radio"
                  [class.selected]="theme.accent() === accent.id"
                  [attr.aria-checked]="theme.accent() === accent.id"
                  [attr.aria-label]="accent.label"
                  [style.--swatch]="accent.color"
                  (click)="theme.setAccent(accent.id)"
                >
                  @if (theme.accent() === accent.id) {
                    <ion-icon name="checkmark" aria-hidden="true" />
                  }
                </button>
              }
            </div>
          </div>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-item button routerLink="/mais/conta">
          <ion-icon slot="start" name="shield-checkmark-outline" color="primary" aria-hidden="true" />
          <ion-label>Conta e segurança</ion-label>
        </ion-item>
        <ion-item button detail="false" [href]="'mailto:' + contactEmail">
          <ion-icon slot="start" name="help-circle-outline" color="primary" aria-hidden="true" />
          <ion-label>
            Ajuda e contato
            <p>{{ contactEmail }}</p>
          </ion-label>
        </ion-item>
        <ion-item button routerLink="/privacidade">
          <ion-icon slot="start" name="lock-closed-outline" color="primary" aria-hidden="true" />
          <ion-label>Política de privacidade</ion-label>
        </ion-item>
        <ion-item button routerLink="/termos">
          <ion-icon slot="start" name="document-text-outline" color="primary" aria-hidden="true" />
          <ion-label>Termos de uso</ion-label>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-item button detail="false" (click)="auth.logout()">
          <ion-icon slot="start" name="log-out-outline" color="danger" aria-hidden="true" />
          <ion-label color="danger">Sair</ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
export class MorePage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly accents = ACCENTS;
  protected readonly contactEmail = CONTACT_EMAIL;

  constructor() {
    addIcons({
      airplaneOutline,
      checkmark,
      documentTextOutline,
      helpCircleOutline,
      lockClosedOutline,
      logOutOutline,
      peopleOutline,
      pricetagsOutline,
      repeatOutline,
      shieldCheckmarkOutline,
      trendingUpOutline,
      walletOutline,
    });
  }
}
