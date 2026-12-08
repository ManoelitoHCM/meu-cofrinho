// Conferência antes de publicar o site (roda no deploy:web, e roda sozinha com: npm run check:release).
// Para o deploy com erro se algo que não pode ir ao ar ficou para trás.
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const problems = [];

// 1. O e-mail de contato ainda é o marcador (aparece no menu Mais, na política, nos termos e no .github/SECURITY.md).
for (const path of ['src/app/core/contact.ts', '../.github/SECURITY.md']) {
  if (read(path).includes('[EMAIL DE CONTATO]')) {
    problems.push(`Troque o marcador [EMAIL DE CONTATO] em ${path.replaceAll('../', '')} pelo e-mail de contato real.`);
  }
}

// 2. A CSP do firebase.json precisa liberar a API; senão o navegador bloqueia todas as chamadas.
const apiUrl = read('src/environments/environment.ts').match(/apiUrl:\s*'([^']+)'/)?.[1];
const csp = JSON.parse(read('firebase.json'))
  .hosting.headers.flatMap((rule) => rule.headers)
  .find((header) => header.key === 'Content-Security-Policy')?.value;
const connectSrc = csp?.split(';').find((directive) => directive.trim().startsWith('connect-src')) ?? '';
if (!apiUrl) {
  problems.push('Não achei o apiUrl em src/environments/environment.ts.');
} else if (!connectSrc.split(/\s+/).includes(new URL(apiUrl).origin)) {
  problems.push(`Ponha ${new URL(apiUrl).origin} no connect-src da Content-Security-Policy em firebase.json.`);
}

if (problems.length > 0) {
  console.error('Publicação bloqueada:');
  problems.forEach((problem) => console.error(`- ${problem}`));
  process.exit(1);
}
console.log('Conferência ok: pode publicar.');
