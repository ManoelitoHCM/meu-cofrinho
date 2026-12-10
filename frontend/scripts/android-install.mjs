// Instala o app no celular ligado no USB, falando com a API de produção (Azure): npm run android:install
// Para uso pessoal, fora da Play Store. Faz o build do site, copia para o projeto Android, gera o APK de
// debug e instala por cima do que já estiver no aparelho (adb install -r: a sessão continua).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
const adbPath = join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const adb = existsSync(adbPath) ? adbPath : 'adb';

function run(command, cwd = root) {
  console.log(`\n> ${command}`);
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    console.error(`\nFalhou: ${command}`);
    process.exit(result.status ?? 1);
  }
}

function connectedDevices() {
  try {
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

// Confere o aparelho antes do build, para não esperar à toa.
const devices = connectedDevices();
if (devices.length === 0) {
  console.error('Nenhum aparelho conectado. Ligue o celular no USB (com a depuração USB ativa) e aceite o aviso no celular.');
  process.exit(1);
}

run('npm run build');
run('npx cap sync android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
run(`${gradlew} assembleDebug`, join(root, 'android'));

const apk = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
for (const serial of devices) {
  console.log(`\n> adb -s ${serial} install -r app-debug.apk`);
  execFileSync(adb, ['-s', serial, 'install', '-r', apk], { stdio: 'inherit' });
}
console.log('\nPronto: abra o Cabe no Cartão no celular.');
