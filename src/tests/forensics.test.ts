import { describe, it, expect } from 'vitest';
import { hexView, printableText, checksum, timestampConvert } from '@/lib/forensics';

const ab = new TextEncoder().encode('Hello World! 123').buffer;

describe('hexView', () => {
  it('produces hex lines', () => {
    const { lines } = hexView(ab);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0].hex).toContain('48'); // 'H'
  });
});

describe('printableText', () => {
  it('extracts printable strings', () => {
    const out = printableText(ab);
    expect(out).toContain('Hello');
  });
});

describe('checksum', () => {
  it('sha256 of known input', async () => {
    const h = await checksum(ab, 'SHA-256');
    expect(h.length).toBe(64);
  });
});

describe('timestampConvert', () => {
  it('converts seconds', () => {
    const out = timestampConvert('1700000000');
    expect(out).toContain('2023');
  });
  it('converts milliseconds', () => {
    const out = timestampConvert('1700000000000');
    expect(out).toContain('2023');
  });
});
