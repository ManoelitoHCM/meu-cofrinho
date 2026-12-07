/**
 * Código de convite do casal: 8 símbolos, mostrados como "ABCD-EFGH". O mesmo alfabeto do
 * InviteCode do back, sem os que se confundem (0 e O, 1 e I).
 */
export const INVITE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const LENGTH = 8;

/** O que a pessoa digita → só letras e números, em maiúsculas, até 8. */
export function normalizeInviteCode(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LENGTH);
}

/** Máscara do campo: o traço aparece depois do 4º símbolo ("ABCDE" → "ABCD-E"). */
export function formatInviteCode(text: string): string {
  const code = normalizeInviteCode(text);
  return code.length > LENGTH / 2 ? `${code.slice(0, LENGTH / 2)}-${code.slice(LENGTH / 2)}` : code;
}

/** Tem os 8 símbolos do alfabeto? Só então vale mandar para a API. */
export function isInviteCodeComplete(text: string): boolean {
  const code = normalizeInviteCode(text);
  return code.length === LENGTH && [...code].every((char) => INVITE_ALPHABET.includes(char));
}
