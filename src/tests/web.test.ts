import { describe, it, expect } from 'vitest';
import { runWebTool } from '@/lib/web';

describe('JSON', () => {
  it('format', () => {
    const r = runWebTool('json-format', '{"a":1,"b":2}');
    expect(r.success).toBe(true);
    expect(r.output).toContain('"a": 1');
  });
  it('validate valid', () => {
    const r = runWebTool('json-validate', '{"a":1}');
    expect(r.success).toBe(true);
  });
  it('validate invalid', () => {
    const r = runWebTool('json-validate', '{bad');
    expect(r.success).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });
});

describe('XML', () => {
  it('format', () => {
    const r = runWebTool('xml-format', '<a><b/></a>');
    expect(r.success).toBe(true);
  });
});

describe('URL', () => {
  it('parse', () => {
    const r = runWebTool('url-parse', 'https://example.com:8080/path?q=1#sec');
    expect(r.success).toBe(true);
    expect(r.output).toContain('https:');
  });
});

describe('JWT', () => {
  it('inspect', () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({ sub: '123' }));
    const r = runWebTool('jwt-inspect', `${header}.${payload}.sig`);
    expect(r.success).toBe(true);
    expect(r.output).toContain('HS256');
    expect(r.output).toContain('123');
    // warnings about signature not verified
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe('HTTP status', () => {
  it('reference', () => {
    const r = runWebTool('http-status', '');
    expect(r.success).toBe(true);
    expect(r.output).toContain('200 OK');
    expect(r.output).toContain('404 Not Found');
  });
});
