/**
 * E434 - codigo TOTP (SHA1, 6 digitos, 30s) calculado direto no Node, sem
 * dependencia externa. Os segredos vem de `e434.credenciais.json` (arquivo
 * gerado pelo ambiente de teste, nunca contem credencial real de producao).
 */
import crypto from 'node:crypto';

function base32Decode(secretBase32: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const normalized = secretBase32.toUpperCase().replace(/=+$/, '');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of normalized) {
    const value = alphabet.indexOf(ch);
    if (value < 0) throw new Error(`caractere base32 invalido: ${ch}`);
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

export function totp(secretBase32: string, timestampMs: number = Date.now()): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(0, 0);
  counter.writeUInt32BE(Math.floor(timestampMs / 1000 / 30) >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
}

/** Espera um codigo que ainda nao foi usado nesta janela de 30s (anti-replay). */
export async function freshTotp(secret: string, lastCode?: string): Promise<string> {
  let code = totp(secret);
  if (lastCode === code) {
    const waitMs = 30_000 - (Date.now() % 30_000) + 800;
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, waitMs));
    code = totp(secret);
  }
  return code;
}