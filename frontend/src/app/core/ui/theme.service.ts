import { Injectable, signal } from '@angular/core';

/** Cores de destaque oferecidas em Perfil › Cor do app. Os ids batem com $accents em theme/variables.scss. */
export const ACCENTS = [
  { id: 'green', label: 'Verde', color: '#1b7a50' },
  { id: 'blue', label: 'Azul', color: '#1f6fd1' },
  { id: 'purple', label: 'Roxo', color: '#6a45d1' },
  { id: 'teal', label: 'Petróleo', color: '#0e7c7e' },
  { id: 'orange', label: 'Laranja', color: '#c2541b' },
  { id: 'pink', label: 'Rosa', color: '#b83a76' },
] as const;

export type AccentId = (typeof ACCENTS)[number]['id'];

export const DEFAULT_ACCENT: AccentId = 'green';
const STORAGE_KEY = 'meu-cofrinho.accent';

/**
 * Cor de destaque do app. Só grava data-accent no <html>; quem troca as cores é o CSS
 * (:root[data-accent='...'] em variables.scss). A escolha fica no aparelho, não na conta.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly accent = signal<AccentId>(readStoredAccent());

  /** Aplica a cor salva. Chamado na abertura do app, antes da primeira tela. */
  restore(): void {
    this.apply(this.accent());
  }

  setAccent(id: AccentId): void {
    this.accent.set(id);
    localStorage.setItem(STORAGE_KEY, id);
    this.apply(id);
  }

  private apply(id: AccentId): void {
    document.documentElement.dataset['accent'] = id;
    // Cor da barra do navegador (Chrome no Android) e da janela do PWA instalado.
    const color = ACCENTS.find((accent) => accent.id === id)?.color;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color ?? '');
  }
}

/** Valor salvo inválido (versão antiga, edição manual) cai na cor padrão. */
function readStoredAccent(): AccentId {
  const stored = localStorage.getItem(STORAGE_KEY);
  return ACCENTS.some((accent) => accent.id === stored) ? (stored as AccentId) : DEFAULT_ACCENT;
}
