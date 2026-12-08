import { describe, it, expect } from 'vitest';
import { runMiscTool } from '@/lib/misc';

const ab = new TextEncoder().encode('a,b\n1,2\n3,4').buffer;

describe('CSV', () => {
  it('views csv', async () => {
    const r = (await runMiscTool('csv-view', ab)) as any;
    expect(r.success).toBe(true);
    expect(r.output).toContain('a');
  });
});

describe('Text compare', () => {
  it('diffs', async () => {
    const r = (await runMiscTool('text-compare', 'line1\nline2', { inputB: 'line1\nline3' })) as any;
    expect(r.success).toBe(true);
    expect(r.output).toContain('+ line3');
  });
});

describe('Text stats', () => {
  it('counts', async () => {
    const r = (await runMiscTool('text-stats', 'hello world')) as any;
    expect(r.success).toBe(true);
    expect(r.output).toContain('Words: 2');
  });
});

describe('Unicode inspect', () => {
  it('code points', async () => {
    const r = (await runMiscTool('unicode-inspect', 'A')) as any;
    expect(r.success).toBe(true);
    expect(r.output).toContain('U+0041');
  });
});

describe('Number convert', () => {
  it('converts base', async () => {
    const r = (await runMiscTool('number-convert', 'FF', { fromBase: 16, toBase: 10 })) as any;
    expect(r.success).toBe(true);
    expect(r.output).toBe('255');
  });
});
