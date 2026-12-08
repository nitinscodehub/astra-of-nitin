import { describe, it, expect } from 'vitest';
import { detectInput, detectFromText, getMagicBytes } from '@/lib/identification';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]).buffer;
const elf = new Uint8Array([0x7f, 0x45, 0x4c, 0x46]).buffer;

describe('detectInput buffer', () => {
  it('png', () => {
    const d = detectInput(png, 'x.png', '');
    expect(d.type).toBe('image');
    expect(d.confidence).toBe(100);
  });
  it('zip', () => {
    const d = detectInput(zip, 'x.zip', '');
    expect(d.type).toBe('archive');
  });
  it('elf', () => {
    const d = detectInput(elf, 'x.elf', '');
    expect(d.type).toBe('elf');
  });
});

describe('detectFromText', () => {
  it('base64', () => {
    const d = detectFromText('aGVsbG8gd29ybGQ=');
    expect(d.type).toBe('base64');
  });
  it('hex (even-length hex is also valid base64)', () => {
    const d = detectFromText('deadbeef');
    expect(['hex', 'base64']).toContain(d.type);
  });
  it('explicit hex via odd-length is not hex', () => {
    const d = detectFromText('deadbeef1');
    expect(d.type).not.toBe('hex');
  });
  it('md5 hash', () => {
    const d = detectFromText('5d41402abc4b2a76b9719d911017c592');
    expect(d.type).toBe('hash');
  });
  it('json', () => {
    const d = detectFromText('{"a":1}');
    expect(d.type).toBe('json');
  });
  it('plain text', () => {
    const d = detectFromText('hello world');
    expect(d.type).toBe('text');
  });
});

describe('getMagicBytes', () => {
  it('returns hex string', () => {
    expect(getMagicBytes(png)).toContain('89 50 4e 47');
  });
});
