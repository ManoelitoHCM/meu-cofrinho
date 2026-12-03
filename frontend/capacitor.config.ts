import type { CapacitorConfig } from '@capacitor/cli';

/**
 * App nativo (Android) que empacota o build web de www/browser.
 *
 * CAP_DEV=true (scripts android:dev) libera o que só faz sentido com a API local em HTTP:
 * o WebView abre em https://localhost e, sem isso, bloqueia chamadas http:// ("mixed content").
 * No build de release a variável não existe e tudo fica no padrão seguro.
 */
const dev = process.env['CAP_DEV'] === 'true';

const config: CapacitorConfig = {
  appId: 'br.com.meucofrinho.app',
  appName: 'Meu Cofrinho',
  webDir: 'www/browser',
  android: {
    allowMixedContent: dev,
  },
};

export default config;
