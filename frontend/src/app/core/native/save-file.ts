import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Pasta no cache do app onde fica a última cópia gerada (só uma por vez). */
const EXPORT_DIR = 'exports';

/**
 * Entrega ao usuário um arquivo gerado pelo app.
 * - Navegador: baixa como qualquer download.
 * - Android: o WebView não baixa arquivos. Grava no cache do app (área privada, sem backup, D-105) e abre
 *   o compartilhar do sistema, de onde a pessoa salva nos Arquivos, no Drive ou manda por e-mail.
 */
export async function saveFile(blob: Blob, fileName: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    downloadInBrowser(blob, fileName);
    return;
  }
  // Apaga a cópia anterior: dados pessoais não ficam acumulando no aparelho.
  await Filesystem.rmdir({ path: EXPORT_DIR, directory: Directory.Cache, recursive: true }).catch(
    () => undefined,
  );
  const { uri } = await Filesystem.writeFile({
    path: `${EXPORT_DIR}/${fileName}`,
    data: await toBase64(blob),
    directory: Directory.Cache,
    recursive: true,
  });
  try {
    await Share.share({ title: fileName, files: [uri] });
  } catch (error) {
    // Fechar a janela de compartilhar sem escolher nada não é erro.
    if (!String(error).toLowerCase().includes('cancel')) {
      throw error;
    }
  }
}

function downloadInBrowser(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Dá tempo de o navegador começar o download antes de liberar a memória.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** O plugin de arquivos do Android recebe o conteúdo em Base64. */
function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
