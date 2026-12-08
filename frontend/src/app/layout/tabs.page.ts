import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, cardOutline, homeOutline, receiptOutline, walletOutline } from 'ionicons/icons';

/**
 * Navegação principal: abas embaixo, como em app de banco. Só funções do app (D-197); perfil,
 * cor e segurança ficam no ícone de perfil do Início.
 */
@Component({
  selector: 'app-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        @for (tab of tabs; track tab.path) {
          <ion-tab-button [tab]="tab.path">
            <ion-icon [name]="tab.icon" aria-hidden="true" />
            <ion-label>{{ tab.label }}</ion-label>
          </ion-tab-button>
        }
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  /** Do agora para o futuro: o mês, as compras, os cartões, os próximos meses e o planejamento. */
  protected readonly tabs = [
    { path: 'inicio', label: 'Início', icon: 'home-outline' },
    { path: 'compras', label: 'Compras', icon: 'receipt-outline' },
    { path: 'cartoes', label: 'Cartões', icon: 'card-outline' },
    { path: 'projecao', label: 'Projeção', icon: 'bar-chart-outline' },
    { path: 'planejar', label: 'Planejar', icon: 'wallet-outline' },
  ];

  constructor() {
    // Com componentes standalone, cada ícone usado precisa ser registrado (só os usados entram no bundle).
    addIcons({ homeOutline, receiptOutline, cardOutline, barChartOutline, walletOutline });
  }
}
