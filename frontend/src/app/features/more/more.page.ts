import { Component } from '@angular/core';
import { IonContent, IonHeader, IonText, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-more',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Mais</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-text color="medium">
        <p>Em construção: etapa 14 do plano.</p>
      </ion-text>
    </ion-content>
  `,
})
export class MorePage {}
