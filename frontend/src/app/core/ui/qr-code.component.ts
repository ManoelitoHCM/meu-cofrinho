import { Component, computed, input } from '@angular/core';
import { encode } from 'uqr';

/**
 * Caminho SVG com um quadradinho de 1x1 para cada módulo escuro do QR code.
 * Um único <path> desenha tudo: leve e sem innerHTML (o Angular monta o SVG pelo template).
 */
export function qrPath(modules: readonly (readonly boolean[])[]): string {
  const parts: string[] = [];
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) {
        parts.push(`M${x} ${y}h1v1h-1z`);
      }
    }),
  );
  return parts.join('');
}

/**
 * Desenha um QR code (usado na ativação do MFA). Sempre preto no branco, inclusive no tema escuro:
 * leitor de QR precisa de contraste. A borda branca (4 módulos) é exigência do padrão.
 */
@Component({
  selector: 'app-qr-code',
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      background: #fff;
      color: #000;
      border-radius: 8px;
    }
  `,
  template: `
    <svg [attr.viewBox]="viewBox()" role="img" [attr.aria-label]="label()" shape-rendering="crispEdges">
      <path [attr.d]="path()" fill="currentColor" />
    </svg>
  `,
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly label = input('QR code');

  private readonly qr = computed(() => encode(this.value(), { ecc: 'M', border: 4 }));
  protected readonly viewBox = computed(() => `0 0 ${this.qr().size} ${this.qr().size}`);
  protected readonly path = computed(() => qrPath(this.qr().data));
}
