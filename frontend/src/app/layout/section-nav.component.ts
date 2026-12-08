import { Component, inject, input } from '@angular/core';
import { IonLabel, IonSegment, IonSegmentButton, NavController } from '@ionic/angular';

/** Uma seção de uma aba: o endereço e o nome no botão. */
export interface Section {
  path: string;
  label: string;
}

/** Seções da aba Planejar (D-197). */
export const PLAN_SECTIONS: Section[] = [
  { path: '/planejar', label: 'Orçamento' },
  { path: '/planejar/viagens', label: 'Viagens' },
  { path: '/planejar/casal', label: 'Casal' },
];

/** Seções da aba Cartões (D-197). */
export const CARD_SECTIONS: Section[] = [
  { path: '/cartoes', label: 'Cartões' },
  { path: '/cartoes/contas-fixas', label: 'Contas fixas' },
];

/**
 * Botões de seção no topo de uma aba (Planejar: Orçamento, Viagens, Casal). Cada seção é uma
 * tela com endereço próprio; trocar de seção vira a raiz da aba (navigateRoot), sem animação
 * e sem botão voltar, e a aba lembra a última seção aberta.
 */
@Component({
  selector: 'app-section-nav',
  imports: [IonSegment, IonSegmentButton, IonLabel],
  template: `
    <ion-segment [value]="current()" (ionChange)="open($event.detail.value)">
      @for (section of sections(); track section.path) {
        <ion-segment-button [value]="section.path">
          <ion-label>{{ section.label }}</ion-label>
        </ion-segment-button>
      }
    </ion-segment>
  `,
})
export class SectionNavComponent {
  readonly sections = input.required<Section[]>();
  /** O endereço da seção desta tela. */
  readonly current = input.required<string>();

  private readonly navController = inject(NavController);

  protected open(path: unknown): void {
    if (typeof path === 'string' && path !== this.current()) {
      void this.navController.navigateRoot(path, { animated: false });
    }
  }
}
