// Liga a porta 8080 de cada aparelho/emulador conectado à porta 8080 do computador (adb reverse),
// para o app Android em desenvolvimento chamar a API local em http://localhost:8080.
// Precisa ser refeito a cada vez que o emulador inicia ou o celular reconecta (USB ou Wi-Fi).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
const adbPath = join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const adb = existsSync(adbPath) ? adbPath : 'adb';

function connectedDevices() {
  try {
    // Linhas de `adb devices`: "<serial>\tdevice". Ignora "offline" e "unauthorized".
    return execFileSync(adb, ['devices'], { encoding: 'utf8' })
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.split('\t'))
      .filter(([serial, state]) => serial && state === 'device')
      .map(([serial]) => serial);
  } catch {
    return [];
  }
}

const devices = connectedDevices();
if (devices.length === 0) {
  // Não derruba o build: o aparelho pode ainda não estar ligado.
  console.warn('Aviso: nenhum aparelho conectado. Com o emulador ou o celular ligado, rode: npm run android:reverse');
}
for (const serial of devices) {
  try {
    execFileSync(adb, ['-s', serial, 'reverse', 'tcp:8080', 'tcp:8080'], { stdio: 'pipe' });
    console.log(`adb reverse ok em ${serial}: localhost:8080 do aparelho → localhost:8080 do computador.`);
  } catch {
    console.warn(`Aviso: adb reverse falhou em ${serial}.`);
  }
}
