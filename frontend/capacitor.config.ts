import type { CapacitorConfig } from '@capacitor/cli';

/** App nativo (Android) que empacota o build web de www/browser. */
const config: CapacitorConfig = {
  appId: 'br.com.meucofrinho.app',
  appName: 'Meu Cofrinho',
  webDir: 'www/browser',
};

export default config;
