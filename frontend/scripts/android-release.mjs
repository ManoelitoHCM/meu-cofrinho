// Build de release do app Android para a Play Store: npm run android:release
// Gera o .aab (o que vai para a Play Store) e um .apk assinado (para instalar direto ou guardar),
// e copia os dois para frontend/release/ com a versão no nome. Para no primeiro erro.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const version = JSON.parse(read('package.json')).version;

function run(command, cwd = root) {
  console.log(`\n> ${command}`);
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    console.error(`\nFalhou: ${command}`);
    process.exit(result.status ?? 1);
  }
}

// 1. Conferências que só valem para o app Android (as do site rodam no check:release, logo abaixo).
const problems = [];
if (!existsSync(join(root, 'android', 'keystore.properties'))) {
  problems.push('Falta android/keystore.properties (chave de envio). Veja frontend/PLAY_STORE.md.');
}
const apiUrl = read('src/environments/environment.ts').match(/apiUrl:\s*'([^']+)'/)?.[1] ?? '';
if (!apiUrl.startsWith('https://')) {
  problems.push(`A API de produção precisa ser HTTPS (environment.ts tem "${apiUrl}").`);
}
// HTTP sem TLS só pode existir no manifesto de debug (src/debug), nunca no main.
const manifest = read('android/app/src/main/AndroidManifest.xml');
if (/usesCleartextTraffic="true"|networkSecurityConfig/.test(manifest)) {
  problems.push('O AndroidManifest.xml de main libera HTTP: isso só pode ficar em src/debug.');
}
if (version === '0.0.0') {
  problems.push('Defina a versão no package.json (npm version 1.0.0): ela vira o versionName e o versionCode.');
}
if (problems.length > 0) {
  console.error('Build de release bloqueado:');
  problems.forEach((problem) => console.error(`- ${problem}`));
  process.exit(1);
}

// 2. Site (marcadores e CSP), build de produção, cópia para o projeto Android e build assinado.
run('npm run check:release');
run('npm run build');
run('npx cap sync android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
run(`${gradlew} bundleRelease assembleRelease`, join(root, 'android'));

// 3. Guarda os arquivos com a versão no nome (frontend/release/ fica fora do Git).
const outputs = join(root, 'android', 'app', 'build', 'outputs');
const releaseDir = join(root, 'release');
mkdirSync(releaseDir, { recursive: true });
const aab = join(releaseDir, `cabe-no-cartao-${version}.aab`);
const apk = join(releaseDir, `cabe-no-cartao-${version}.apk`);
copyFileSync(join(outputs, 'bundle', 'release', 'app-release.aab'), aab);
copyFileSync(join(outputs, 'apk', 'release', 'app-release.apk'), apk);

console.log(`\nPronto (versão ${version}):`);
console.log(`- Play Store: ${aab}`);
console.log(`- Instalar direto: ${apk}`);
console.log('Antes do próximo envio, suba a versão: npm version patch (ou minor/major).');
