import type { ToolResult } from '@/types';

// Base64
export function base64Encode(input: string): string {
  return btoa(unescape(encodeURIComponent(input)));
}

export function base64Decode(input: string): string {
  try {
    const decoded = decodeURIComponent(escape(atob(input)));
    return decoded;
  } catch (e) {
    throw new Error('Invalid Base64 input');
  }
}

// Base32
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  while (bits.length % 5 !== 0) bits += '0';
  let out = '';
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5);
    out += BASE32_ALPHABET[parseInt(chunk, 2)];
  }
  while (out.length % 8 !== 0) out += '=';
  return out;
}

export function base32Decode(input: string): string {
  const clean = input.replace(/=+$/, '');
  if (!/^[A-Z2-7]+$/.test(clean)) throw new Error('Invalid Base32 input');
  let bits = '';
  for (const c of clean) {
    const idx = BASE32_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error('Invalid Base32 character');
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

// Base58
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function base58Encode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  // Convert to big integer then to base58
  let digits: number[] = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      digits[i] = digits[i] * 256 + carry;
      carry = Math.floor(digits[i] / 58);
      digits[i] %= 58;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let leadingZeros = 0;
  for (const b of bytes) {
    if (b === 0) leadingZeros++;
    else break;
  }
  let out = BASE58_ALPHABET.repeat(leadingZeros);
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58_ALPHABET[digits[i]];
  return out;
}

export function base58Decode(input: string): string {
  if (!/^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/.test(input))
    throw new Error('Invalid Base58 input');
  let digits: number[] = [0];
  for (const c of input) {
    const idx = BASE58_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error('Invalid Base58 character');
    let carry = idx;
    for (let i = 0; i < digits.length; i++) {
      digits[i] = digits[i] * 58 + carry;
      carry = Math.floor(digits[i] / 256);
      digits[i] %= 256;
    }
    while (carry > 0) {
      digits.push(carry % 256);
      carry = Math.floor(carry / 256);
    }
  }
  let leadingZeros = 0;
  for (const c of input) {
    if (c === '1') leadingZeros++;
    else break;
  }
  const bytes = new Uint8Array([...new Uint8Array(leadingZeros).fill(0), ...digits.reverse()]);
  return new TextDecoder().decode(bytes);
}

// Hex
export function hexEncode(input: string): string {
  return Array.from(new TextEncoder().encode(input))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexDecode(input: string): string {
  const clean = input.replace(/\s/g, '');
  if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error('Invalid hex input');
  if (clean.length % 2 !== 0) throw new Error('Hex input must have even length');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

// Binary
export function binaryEncode(input: string): string {
  return Array.from(new TextEncoder().encode(input))
    .map((b) => b.toString(2).padStart(8, '0'))
    .join(' ');
}

export function binaryDecode(input: string): string {
  const clean = input.replace(/\s/g, '');
  if (!/^[01]+$/.test(clean)) throw new Error('Invalid binary input');
  if (clean.length % 8 !== 0) throw new Error('Binary input must be byte-aligned (multiple of 8)');
  const bytes = new Uint8Array(clean.length / 8);
  for (let i = 0; i < clean.length; i += 8) {
    bytes[i / 8] = parseInt(clean.slice(i, i + 8), 2);
  }
  return new TextDecoder().decode(bytes);
}

// ROT13
export function rot13(input: string): string {
  return input.replace(/[a-zA-Z]/g, (c) => {
    const code = c.charCodeAt(0);
    const base = code >= 97 ? 97 : 65;
    return String.fromCharCode(((code - base + 13) % 26) + base);
  });
}

// Caesar
export function caesar(input: string, shift: number): string {
  return input.replace(/[a-zA-Z]/g, (c) => {
    const code = c.charCodeAt(0);
    const base = code >= 97 ? 97 : 65;
    return String.fromCharCode(((code - base + shift) % 26 + 26) % 26 + base);
  });
}

// Atbash
export function atbash(input: string): string {
  return input.replace(/[a-zA-Z]/g, (c) => {
    const code = c.charCodeAt(0);
    const base = code >= 97 ? 97 : 65;
    return String.fromCharCode(base + (25 - (code - base)));
  });
}

// Morse
const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....',
  '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.', '/': '-..-.', '(': '-.--.',
  ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-',
  '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
};
const MORSE_REVERSE: Record<string, string> = {};
Object.entries(MORSE_MAP).forEach(([k, v]) => { MORSE_REVERSE[v] = k; });

export function morseEncode(input: string): string {
  return input
    .toUpperCase()
    .split('')
    .map((c) => (c === ' ' ? '   ' : MORSE_MAP[c] || ''))
    .join(' ');
}

export function morseDecode(input: string): string {
  // Support both " / " and 3-space word separators
  const normalized = input.trim().replace(/\s*\/\s*/g, '   ');
  const words = normalized.split(/\s{3,}/);
  return words
    .map((w) =>
      w
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => MORSE_REVERSE[code] || '?')
        .join(''),
    )
    .join(' ');
}

// URL
export function urlEncode(input: string): string {
  return encodeURIComponent(input);
}

export function urlDecode(input: string): string {
  return decodeURIComponent(input);
}

// HTML entities
const ENTITY_MAP: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};
const DECODE_MAP: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ',
};
export function htmlEntitiesEncode(input: string): string {
  return input.replace(/[&<>"']/g, (c) => ENTITY_MAP[c]);
}
export function htmlEntitiesDecode(input: string): string {
  return input
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
      if (DECODE_MAP[match]) return DECODE_MAP[match];
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const code = parseInt(entity.slice(2), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      if (entity.startsWith('#')) {
        const code = parseInt(entity.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return match;
    });
}

// Text reversal
export function reverseText(input: string): string {
  return input.split('').reverse().join('');
}

// Frequency analysis
export function frequencyAnalysis(input: string): string {
  const freq: Record<string, number> = {};
  let total = 0;
  for (const c of input) {
    if (/[a-zA-Z]/.test(c)) {
      const lc = c.toLowerCase();
      freq[lc] = (freq[lc] || 0) + 1;
      total++;
    }
  }
  const lines = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `${c}: ${n} (${((n / total) * 100).toFixed(2)}%)`);
  return `Total letters: ${total}\n` + lines.join('\n');
}

// Number base conversion
export function convertBase(input: string, fromBase: number, toBase: number): string {
  if (fromBase < 2 || fromBase > 36 || toBase < 2 || toBase > 36)
    throw new Error('Base must be between 2 and 36');
  const decimal = parseInt(input, fromBase);
  if (isNaN(decimal)) throw new Error(`Invalid input for base ${fromBase}`);
  if (toBase === 10) return String(decimal);
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let n = Math.abs(decimal);
  let out = '';
  if (n === 0) return '0';
  while (n > 0) {
    out = digits[n % toBase] + out;
    n = Math.floor(n / toBase);
  }
  return decimal < 0 ? '-' + out : out;
}

// ASCII/Unicode
export function asciiEncode(input: string): string {
  return Array.from(input)
    .map((c) => c.charCodeAt(0).toString())
    .join(' ');
}

export function asciiDecode(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => String.fromCharCode(parseInt(n, 10)))
    .join('');
}

// Hash generation using Web Crypto
export async function hashGenerate(
  input: string,
  algorithm: 'SHA-256' | 'SHA-512' | 'MD5' | 'SHA-1' = 'SHA-256',
): Promise<string> {
  const msgBuffer = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest(algorithm, msgBuffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Hash format identification
export function hashIdentify(input: string): string {
  const clean = input.trim().toLowerCase();
  const len = clean.length;
  if (!/^[0-9a-f]+$/.test(clean)) return 'Not a hexadecimal hash';
  if (len === 32) return 'Likely MD5';
  if (len === 40) return 'Likely SHA-1';
  if (len === 64) return 'Likely SHA-256';
  if (len === 128) return 'Likely SHA-512';
  return `Unknown hash format (${len} hex characters)`;
}

export function runCryptoTool(
  toolId: string,
  input: string,
  extra?: Record<string, any>,
): ToolResult | Promise<ToolResult> {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'base64-encode':
        return { success: true, output: base64Encode(input), explanation: 'Base64 encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base64-decode':
        return { success: true, output: base64Decode(input), explanation: 'Base64 decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base32-encode':
        return { success: true, output: base32Encode(input), explanation: 'Base32 encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base32-decode':
        return { success: true, output: base32Decode(input), explanation: 'Base32 decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base58-encode':
        return { success: true, output: base58Encode(input), explanation: 'Base58 encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base58-decode':
        return { success: true, output: base58Decode(input), explanation: 'Base58 decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'hex-encode':
        return { success: true, output: hexEncode(input), explanation: 'Hexadecimal encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'hex-decode':
        return { success: true, output: hexDecode(input), explanation: 'Hexadecimal decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'binary-encode':
        return { success: true, output: binaryEncode(input), explanation: 'Binary encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'binary-decode':
        return { success: true, output: binaryDecode(input), explanation: 'Binary decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'rot13':
        return { success: true, output: rot13(input), explanation: 'ROT13 (Caesar shift 13) transformed output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'caesar': {
        const shift = Number(extra?.shift ?? 0);
        return { success: true, output: caesar(input, shift), explanation: `Caesar cipher with shift ${shift}.`, technicalDetails: [], warnings, errors: [], meta: { shift: String(shift) } };
      }
      case 'atbash':
        return { success: true, output: atbash(input), explanation: 'Atbash cipher (mirror alphabet) transformed output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'morse-encode':
        return { success: true, output: morseEncode(input), explanation: 'Morse code encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'morse-decode':
        return { success: true, output: morseDecode(input), explanation: 'Morse code decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'url-encode':
        return { success: true, output: urlEncode(input), explanation: 'URL-encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'url-decode':
        return { success: true, output: urlDecode(input), explanation: 'URL-decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'html-entities-encode':
        return { success: true, output: htmlEntitiesEncode(input), explanation: 'HTML entities encoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'html-entities-decode':
        return { success: true, output: htmlEntitiesDecode(input), explanation: 'HTML entities decoded output.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'reverse-text':
        return { success: true, output: reverseText(input), explanation: 'Text reversed.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'frequency-analysis':
        return { success: true, output: frequencyAnalysis(input), explanation: 'Letter frequency analysis (helpful for classical cipher breaking).', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'hash-identify':
        return { success: true, output: hashIdentify(input), explanation: 'Identifies likely hash algorithm by length.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'base-convert': {
        const out = convertBase(input, Number(extra?.fromBase ?? 16), Number(extra?.toBase ?? 10));
        return { success: true, output: out, explanation: `Converted from base ${extra?.fromBase ?? 16} to base ${extra?.toBase ?? 10}.`, technicalDetails: [], warnings, errors: [], meta: {} };
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown crypto tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
