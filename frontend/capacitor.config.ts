import type { CapacitorConfig } from '@capacitor/cli';

/** App nativo (Android) que empacota o build web de www/browser. */
const config: CapacitorConfig = {
  appId: 'br.com.cabenocartao.app',
  appName: 'Cabe no Cartão',
  webDir: 'www/browser',
  plugins: {
    // Lembretes (D-201): o ícone pequeno da barra de status é um sino branco (res/drawable), na cor do app.
    LocalNotifications: {
      smallIcon: 'ic_stat_reminder',
      iconColor: '#1f6fd1',
    },
  },
};

export default config;
