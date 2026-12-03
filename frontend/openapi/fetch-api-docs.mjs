// Baixa o contrato OpenAPI da API local para openapi/api-docs.json.
// Uso: com o backend rodando (mvn spring-boot:run), execute `npm run api:update`.
import { writeFile } from 'node:fs/promises';

const url = process.env.API_DOCS_URL ?? 'http://localhost:8080/v3/api-docs';

const response = await fetch(url).catch(() => null);
if (!response?.ok) {
  console.error(`Não consegui baixar ${url}. O backend está rodando no perfil dev?`);
  process.exit(1);
}

const spec = await response.json();
await writeFile(new URL('./api-docs.json', import.meta.url), JSON.stringify(spec, null, 2) + '\n');
console.log(`Contrato salvo em openapi/api-docs.json (${Object.keys(spec.paths).length} rotas).`);
