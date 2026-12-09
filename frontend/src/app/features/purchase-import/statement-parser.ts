/**
 * Leitura da fatura exportada pelo banco, em CSV ou OFX (D-205). Tudo acontece no aparelho: o
 * arquivo não vai para a API. Cada banco tem o seu formato, então a leitura procura as colunas pelo
 * nome e aceita os jeitos mais comuns de escrever data e valor.
 */

/** Uma compra lida do arquivo. amount é o valor desta linha (a parcela, se for parcelada), sempre positivo. */
export interface StatementLine {
  /** Linha do arquivo (no OFX, a posição da transação), para apontar o que não deu para ler. */
  row: number;
  /** AAAA-MM-DD. */
  date: string;
  /** Sem a marcação da parcela ("Loja - Parcela 2/10" → "Loja"). */
  description: string;
  amount: number;
  installment: { current: number; total: number } | null;
}

export interface ParsedStatement {
  format: 'csv' | 'ofx';
  lines: StatementLine[];
  /** Pagamentos da fatura, estornos e créditos: não são compras. */
  skipped: number;
  /** Linhas com data ou valor que não deu para ler. */
  invalid: number[];
}

/** O arquivo não tem as colunas de data, descrição e valor, ou não tem nenhuma linha. */
export class StatementFormatError extends Error {}

interface RawLine {
  row: number;
  date: string;
  description: string;
  amount: number;
}

const MAX_DESCRIPTION = 100;
/** O que se lê da descrição no arquivo, antes de tirar a parcela, que costuma vir no fim. */
const MAX_RAW_DESCRIPTION = 500;

/**
 * Bytes → texto. Os bancos exportam em UTF-8 ou no padrão antigo do Windows (acentos em
 * Windows-1252); tenta o primeiro e, se os bytes não forem UTF-8 válido, usa o segundo.
 */
export function decodeStatement(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

export function parseStatement(text: string): ParsedStatement {
  const ofx = /<OFX>|OFXHEADER/i.test(text);
  const raw = ofx ? parseOfx(text) : parseCsv(text);
  if (raw.lines.length === 0) {
    throw new StatementFormatError('Não encontramos compras no arquivo.');
  }
  // O sinal das compras muda de banco para banco (no Nubank é positivo; no OFX, negativo). Quase
  // tudo numa fatura é compra, então o sinal mais comum é o delas; o outro é pagamento ou estorno.
  const negatives = raw.lines.filter((line) => line.amount < 0).length;
  const sign = negatives > raw.lines.length - negatives ? -1 : 1;
  const purchases = raw.lines.filter((line) => line.amount * sign > 0);
  return {
    format: ofx ? 'ofx' : 'csv',
    lines: purchases.map((line) => {
      const { description, installment } = splitInstallment(line.description);
      return {
        row: line.row,
        date: line.date,
        description: (description || 'Compra importada').slice(0, MAX_DESCRIPTION),
        amount: Math.abs(line.amount),
        installment,
      };
    }),
    skipped: raw.lines.length - purchases.length,
    invalid: raw.invalid,
  };
}

/** "2026-11-03", "03/11/2026" ou "03/11/26" → "2026-11-03"; null se não for uma data válida. */
export function parseDate(text: string): string | null {
  const value = text.trim();
  let year: number;
  let month: number;
  let day: number;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const br = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/);
  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (br) {
    [day, month] = [Number(br[1]), Number(br[2])];
    year = br[3].length === 2 ? 2000 + Number(br[3]) : Number(br[3]);
  } else {
    return null;
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > lastDay) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * "R$ 1.234,56", "1234.56", "-45,90", "(45,90)" ou "45,90-" → número; null se não for valor.
 * A vírgula é o separador decimal quando vem depois do último ponto (padrão brasileiro).
 */
export function parseAmount(text: string): number | null {
  let value = text.replace(/R\$|\s/g, '');
  let negative = false;
  if (/^\(.*\)$/.test(value)) {
    negative = true;
    value = value.slice(1, -1);
  }
  if (value.endsWith('-')) {
    negative = true;
    value = value.slice(0, -1);
  }
  if (value.startsWith('-') || value.startsWith('+')) {
    negative = negative || value.startsWith('-');
    value = value.slice(1);
  }
  if (!/^\d[\d.,]*$/.test(value)) {
    return null;
  }
  const decimalComma = value.lastIndexOf(',') > value.lastIndexOf('.');
  const number = Number(
    decimalComma ? value.replace(/\./g, '').replace(',', '.') : value.replace(/,/g, ''),
  );
  if (!Number.isFinite(number)) {
    return null;
  }
  return Math.round((negative ? -number : number) * 100) / 100;
}

const INSTALLMENT_PATTERNS = [
  // "Loja - Parcela 2/10", "LOJA PARC 02/10", "Loja parcela 2 de 10"
  /\s*[-–]?\s*parc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i,
  // "LOJA 02/10" ou "Loja (2/10)", só no fim, para não confundir com uma data no meio do texto
  /\s*[-–]?\s*\(?(\d{1,2})\s*\/\s*(\d{1,2})\)?\s*$/,
];

/**
 * Separa a marcação da parcela ("2/10") da descrição. Antes, junta os espaços repetidos e corta o texto:
 * com milhares de espaços seguidos, os padrões acima travariam a tela (arquivo adulterado).
 */
export function splitInstallment(rawText: string): {
  description: string;
  installment: StatementLine['installment'];
} {
  const text = rawText.replace(/\s+/g, ' ').slice(0, MAX_RAW_DESCRIPTION);
  for (const pattern of INSTALLMENT_PATTERNS) {
    const match = text.match(pattern);
    if (match?.index !== undefined) {
      const current = Number(match[1]);
      const total = Number(match[2]);
      if (total >= 2 && current >= 1 && current <= total) {
        const description = (text.slice(0, match.index) + text.slice(match.index + match[0].length))
          .replace(/[\s\-–]+$/, '')
          .trim();
        return { description, installment: { current, total } };
      }
    }
  }
  return { description: text.trim(), installment: null };
}

function parseOfx(text: string): { lines: RawLine[]; invalid: number[] } {
  const lines: RawLine[] = [];
  const invalid: number[] = [];
  // OFX 1.x não fecha as tags dos campos (<TRNAMT>-45.90); por isso a leitura vai até o próximo "<".
  text
    .split(/<STMTTRN>/i)
    .slice(1)
    .forEach((block, index) => {
      const body = block.split(/<\/STMTTRN>/i)[0];
      const posted = ofxTag(body, 'DTPOSTED');
      const date = /^\d{8}/.test(posted)
        ? parseDate(`${posted.slice(0, 4)}-${posted.slice(4, 6)}-${posted.slice(6, 8)}`)
        : null;
      const amount = parseAmount(ofxTag(body, 'TRNAMT'));
      const description = ofxTag(body, 'MEMO') || ofxTag(body, 'NAME');
      if (date && amount !== null) {
        lines.push({ row: index + 1, date, description, amount });
      } else {
        invalid.push(index + 1);
      }
    });
  return { lines, invalid };
}

function ofxTag(body: string, name: string): string {
  const match = body.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'));
  return match ? decodeEntities(match[1].trim()) : '';
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

interface Columns {
  date: number;
  description: number;
  amount: number;
}

const DESCRIPTION_HEADERS = [
  'descricao',
  'description',
  'title',
  'titulo',
  'historico',
  'estabelecimento',
  'lancamento',
  'local',
  'nome',
  'memo',
];

function parseCsv(text: string): { lines: RawLine[]; invalid: number[] } {
  const rows = text
    .split(/\r?\n/)
    .map((content, index) => ({ content, row: index + 1 }))
    .filter((line) => line.content.trim() !== '');
  // Alguns bancos põem um título antes do cabeçalho: procura nas primeiras linhas.
  for (const [position, header] of rows.slice(0, 10).entries()) {
    const delimiter = detectDelimiter(header.content);
    const columns = findColumns(splitCsvLine(header.content, delimiter));
    if (!columns) {
      continue;
    }
    const lines: RawLine[] = [];
    const invalid: number[] = [];
    for (const line of rows.slice(position + 1)) {
      const cells = splitCsvLine(line.content, delimiter);
      const date = parseDate(cells[columns.date] ?? '');
      const amount = parseAmount(cells[columns.amount] ?? '');
      if (date && amount !== null) {
        lines.push({ row: line.row, date, description: cells[columns.description] ?? '', amount });
      } else {
        invalid.push(line.row);
      }
    }
    return { lines, invalid };
  }
  throw new StatementFormatError(
    'Não achamos as colunas de data, descrição e valor. Exporte a fatura em CSV ou OFX pelo app ou site do banco.',
  );
}

/** O separador mais frequente no cabeçalho: ponto e vírgula (comum no Brasil), tabulação ou vírgula. */
function detectDelimiter(header: string): string {
  const outsideQuotes = header.replace(/"[^"]*"/g, '');
  const counts = [';', '\t', ','].map((delimiter) => ({
    delimiter,
    count: outsideQuotes.split(delimiter).length - 1,
  }));
  return counts.reduce((best, current) => (current.count > best.count ? current : best)).delimiter;
}

function findColumns(cells: string[]): Columns | null {
  const names = cells.map((cell) => cell.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim());
  const date = names.findIndex(
    (name) => name.startsWith('data') || name === 'date' || name === 'dt',
  );
  const description = names.findIndex((name) => DESCRIPTION_HEADERS.includes(name));
  // "Valor em US$" é a conversão de compra no exterior: o valor em reais é outra coluna.
  const amount = names.findIndex(
    (name) =>
      (name.startsWith('valor') || name === 'amount' || name === 'value') &&
      !/us\$|usd|dolar/.test(name),
  );
  if (date < 0 || description < 0 || amount < 0) {
    return null;
  }
  return { date, description, amount };
}

/** Uma linha do CSV em células, respeitando aspas ("Loja; Centro" é uma célula só). */
function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}
