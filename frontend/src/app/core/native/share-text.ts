import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

/**
 * Manda um texto pelo WhatsApp (D-195, fase 1). Sem conta na Meta e sem guardar telefone:
 * - Android: o compartilhar do sistema, onde a pessoa escolhe o WhatsApp (ou outro app) e o contato.
 * - Navegador: o link oficial wa.me, que abre o WhatsApp Web ou o app com o texto pronto.
 */
export async function shareText(text: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    return;
  }
  try {
    await Share.share({ text });
  } catch (error) {
    // Fechar o compartilhar sem escolher nada não é erro.
    if (!String(error).toLowerCase().includes('cancel')) {
      throw error;
    }
  }
}
