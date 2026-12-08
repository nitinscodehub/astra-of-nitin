import { describe, it, expect } from 'vitest';
import {
  base64Encode, base64Decode,
  base32Encode, base32Decode,
  base58Encode, base58Decode,
  hexEncode, hexDecode,
  binaryEncode, binaryDecode,
  rot13, caesar, atbash,
  morseEncode, morseDecode,
  urlEncode, urlDecode,
  htmlEntitiesEncode, htmlEntitiesDecode,
  reverseText, frequencyAnalysis,
  hashGenerate, hashIdentify,
  convertBase,
  asciiEncode, asciiDecode,
} from '@/lib/crypto';

describe('Base64', () => {
  it('encodes and decodes round-trip', () => {
    const enc = base64Encode('hello world');
    expect(enc).toBe('aGVsbG8gd29ybGQ=');
    expect(base64Decode(enc)).toBe('hello world');
  });
});

describe('Base32', () => {
  it('encodes and decodes round-trip', () => {
    const enc = base32Encode('hello');
    expect(base32Decode(enc)).toBe('hello');
  });
});

describe('Base58', () => {
  it('encodes and decodes round-trip', () => {
    const enc = base58Encode('hello');
    expect(base58Decode(enc)).toBe('hello');
  });
});

describe('Hex', () => {
  it('encodes and decodes round-trip', () => {
    const enc = hexEncode('hi');
    expect(enc).toBe('6869');
    expect(hexDecode(enc)).toBe('hi');
  });
});

describe('Binary', () => {
  it('encodes and decodes round-trip', () => {
    const enc = binaryEncode('hi');
    expect(binaryDecode(enc)).toBe('hi');
  });
});

describe('Ciphers', () => {
  it('ROT13', () => expect(rot13('hello')).toBe('uryyb'));
  it('ROT13 is self-inverse', () => expect(rot13(rot13('hello'))).toBe('hello'));
  it('Caesar shift 3', () => expect(caesar('abc', 3)).toBe('def'));
  it('Atbash', () => expect(atbash('hello')).toBe('svool'));
});

describe('Morse', () => {
  it('encode SOS', () => expect(morseEncode('SOS')).toBe('... --- ...'));
  it('decode SOS', () => expect(morseDecode('... --- ...')).toBe('SOS'));
});

describe('URL / HTML', () => {
  it('url encode/decode', () => expect(urlDecode(urlEncode('a b'))).toBe('a b'));
  it('html entities', () => expect(htmlEntitiesDecode(htmlEntitiesEncode('<script>'))).toBe('<script>'));
});

describe('Reverse / Frequency', () => {
  it('reverse', () => expect(reverseText('hello')).toBe('olleh'));
  it('frequency returns counts', () => {
    const out = frequencyAnalysis('aaab');
    expect(out).toContain('a');
  });
});

describe('Hash', () => {
  it('hashIdentify md5', () => expect(hashIdentify('5d41402abc4b2a76b9719d911017c592')).toContain('MD5'));
  it('hashIdentify sha256', () => expect(hashIdentify('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')).toContain('SHA-256'));
});

describe('Base conversion', () => {
  it('hex to decimal', () => expect(convertBase('FF', 16, 10)).toBe('255'));
  it('binary to decimal', () => expect(convertBase('1010', 2, 10)).toBe('10'));
});

describe('ASCII', () => {
  it('encode/decode', () => expect(asciiDecode(asciiEncode('Hi'))).toBe('Hi'));
});

describe('Hash generate', () => {
  it('sha256 produces 64 hex chars', async () => {
    const h = await hashGenerate('hello', 'SHA-256');
    expect(h.length).toBe(64);
  });
});
