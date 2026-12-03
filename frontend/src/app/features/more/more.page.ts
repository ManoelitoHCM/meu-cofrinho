import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logOutOutline, pricetagsOutline, repeatOutline } from 'ionicons/icons';

import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-more',
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonIcon],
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

  constructor() {
    addIcons({ logOutOutline, pricetagsOutline, repeatOutline });
  }
}
