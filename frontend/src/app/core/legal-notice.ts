import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';

/**
 * Aviso de mudança na política de privacidade ou nos termos (D-221, D-227). Os dois textos prometem
 * "avisamos no app antes de a mudança valer": quem for mudar um deles preenche LEGAL_NOTICE antes de
 * publicar, e a pessoa vê o aviso uma vez, no Início, com o link para ler.
 */
export interface LegalNotice {
  /** Identifica o aviso. Um id novo faz o aviso aparecer de novo para todo mundo. Ex.: '2027-02-anuncios'. */
  id: string;
  /** Qual texto muda. */
  document: 'privacy' | 'terms' | 'both';
  /** Quando a mudança passa a valer, por extenso: "1º de fevereiro de 2027". */
  effectiveAt: string;
  /** O que muda, numa ou duas frases. */
  summary: string;
}

/** A mudança a avisar, ou null. Preencha antes de publicar a política ou os termos novos. */
export const LEGAL_NOTICE: LegalNotice | null = {
  id: '2026-12-nome-novo',
  document: 'both',
  effectiveAt: '15 de dezembro de 2026',
  summary:
    'O Meu Cofrinho passa a se chamar Cabe no Cartão: sua conta, seus dados e o responsável continuam os mesmos. O app também guarda o saldo da conta, só se você digitar em Planejar, para estimar o saldo de cada mês.',
};

/** Último aviso já mostrado neste aparelho. */
export const LEGAL_NOTICE_SEEN_KEY = 'meu-cofrinho.legal-notice-seen';

const TITLES: Record<LegalNotice['document'], string> = {
  privacy: 'A política de privacidade vai mudar',
  terms: 'Os termos de uso vão mudar',
  both: 'A política de privacidade e os termos de uso vão mudar',
};

/** O aviso que ainda falta mostrar, ou null se não há aviso ou se ele já foi visto. */
export function pendingNotice(notice: LegalNotice | null, seenId: string | null): LegalNotice | null {
  return notice && notice.id !== seenId ? notice : null;
}

@Injectable({ providedIn: 'root' })
export class LegalNoticeService {
  private readonly alerts = inject(AlertController);
  private readonly router = inject(Router);

  /** O aviso vigente; os testes trocam. */
  notice: LegalNotice | null = LEGAL_NOTICE;

  /** Mostra o aviso uma vez por aparelho. Fica marcado como visto antes de abrir, mesmo se o app fechar. */
  async showIfPending(): Promise<void> {
    const notice = pendingNotice(this.notice, localStorage.getItem(LEGAL_NOTICE_SEEN_KEY));
    if (!notice) {
      return;
    }
    localStorage.setItem(LEGAL_NOTICE_SEEN_KEY, notice.id);
    const alert = await this.alerts.create({
      header: TITLES[notice.document],
      message: `A partir de ${notice.effectiveAt}. ${notice.summary} Se não concordar, você pode baixar seus dados e excluir a conta em Perfil › Conta.`,
      buttons: [
        { text: 'Entendi', role: 'cancel' },
        { text: 'Ler agora', role: 'read' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'read') {
      await this.router.navigateByUrl(notice.document === 'terms' ? '/termos' : '/privacidade');
    }
  }
}
