// Liga a porta 8080 do aparelho/emulador à porta 8080 do computador (adb reverse),
// para o app Android em desenvolvimento chamar a API local em http://localhost:8080.
// Precisa ser refeito a cada vez que o emulador inicia ou o celular é reconectado.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
const adbPath = join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const adb = existsSync(adbPath) ? adbPath : 'adb';

try {
  execFileSync(adb, ['reverse', 'tcp:8080', 'tcp:8080'], { stdio: 'pipe' });
  console.log('adb reverse ok: localhost:8080 do aparelho → localhost:8080 do computador.');
} catch {
  // Não derruba o build: o aparelho pode ainda não estar ligado.
  console.warn('Aviso: adb reverse falhou (emulador desligado ou celular desconectado?).');
  console.warn('Com o aparelho ligado, rode: npm run android:reverse');
}
