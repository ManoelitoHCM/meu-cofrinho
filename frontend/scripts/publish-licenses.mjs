// Publica as licenças do software de terceiros junto do site e do app (roda sozinho depois do npm run build).
// O Angular grava o 3rdpartylicenses.txt em www/, fora da pasta que vai ao ar (www/browser). Ali dentro ele
// segue com o site e com o app, e os termos de uso apontam para ele: as licenças MIT e a OFL das fontes
// pedem que o aviso acompanhe as cópias (D-220).
import { copyFileSync, existsSync } from 'node:fs';

const from = new URL('../www/3rdpartylicenses.txt', import.meta.url);
const to = new URL('../www/browser/3rdpartylicenses.txt', import.meta.url);

if (!existsSync(from)) {
  console.error('Não achei www/3rdpartylicenses.txt: o build de produção precisa do extractLicenses ligado.');
  process.exit(1);
}
copyFileSync(from, to);
console.log('Licenças publicadas em www/browser/3rdpartylicenses.txt');
