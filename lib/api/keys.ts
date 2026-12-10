/**
 * API-Schlüssel: gcg_live_… / gcg_test_… (32 Byte Zufall, Base62). Gespeichert wird nur
 * HMAC-SHA-256(Pepper, Schlüssel) als Hex; dazu ein Anzeige-Präfix (13 Zeichen).
 * Bei 256 Bit Zufall braucht es keinen langsamen Hash; der Pepper liegt nur in der Umgebung.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { keyPepper, type KeyMode } from './config';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Zufallsstring aus Base62 ohne Verzerrung (Verwerfen von Bytes ≥ 248). */
export function randomBase62(length: number): string {
  let out = '';
  while (out.length < length) {
    for (const b of randomBytes(length * 2)) {
      if (b < 248) out += ALPHABET[b % 62];
      if (out.length === length) break;
    }
  }
  return out;
}

const KEY_RE = /^gcg_(live|test)_([0-9A-Za-z]{43})$/;

export function generateKey(mode: KeyMode): string {
  return `gcg_${mode}_${randomBase62(43)}`;
}

/** Modus eines formal gültigen Schlüssels, sonst null. */
export function keyMode(key: string): KeyMode | null {
  const m = KEY_RE.exec(key);
  return m ? (m[1] as KeyMode) : null;
}

/** Anzeige-Präfix, z. B. "gcg_live_Ab12" – kein Geheimnis. */
export function keyPrefix(key: string): string {
  return key.slice(0, 13);
}

/** HMAC mit Domänentrennung: "key", "token", "ip", "email". */
export function hmacHex(domain: 'key' | 'token' | 'ip' | 'email', value: string): string {
  return createHmac('sha256', keyPepper()).update(`${domain}\u0000${value}`).digest('hex');
}

export function sameHex(a: string, b: string): boolean {
  return a.length === b.length && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
