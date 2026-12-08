import type { ToolResult } from '@/types';

export function formatJson(input: string): string {
  try {
    const parsed = JSON.parse(input);
    return JSON.stringify(parsed, null, 2);
  } catch (e) {
    throw new Error('Invalid JSON: ' + (e as Error).message);
  }
}

export function validateJson(input: string): { valid: boolean; error?: string } {
  try {
    JSON.parse(input);
    return { valid: true };
  } catch (e: any) {
    return { valid: false, error: e.message };
  }
}

export function formatXml(input: string): string {
  // Simple XML formatter (indent tags)
  const formatted = input
    .replace(/>\s*</g, '>\n<')
    .replace(/</g, '\n<')
    .replace(/\n\s*\n/g, '\n');
  return formatted.trim();
}

export function parseUrl(input: string): string {
  try {
    const u = new URL(input);
    const lines = [
      `Protocol: ${u.protocol}`,
      `Host: ${u.host}`,
      `Hostname: ${u.hostname}`,
      `Port: ${u.port || '(default)'}`,
      `Pathname: ${u.pathname}`,
      `Search: ${u.search || '(none)'}`,
      `Hash: ${u.hash || '(none)'}`,
      `Username: ${u.username || '(none)'}`,
      `Password: ${u.password ? '(set)' : '(none)'}`,
    ];
    const params = Array.from(u.searchParams.entries());
    if (params.length) {
      lines.push('');
      lines.push('Query Parameters:');
      for (const [k, v] of params) lines.push(`  ${k} = ${v}`);
    }
    return lines.join('\n');
  } catch (e) {
    throw new Error('Invalid URL: ' + (e as Error).message);
  }
}

const STATUS_CODES: Record<number, string> = {
  200: 'OK', 201: 'Created', 204: 'No Content', 301: 'Moved Permanently', 302: 'Found',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
  429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable',
};

export function runWebTool(toolId: string, input: string): ToolResult {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'json-format':
        return { success: true, output: formatJson(input), explanation: 'Pretty-printed JSON.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'json-validate': {
        const r = validateJson(input);
        return { success: r.valid, output: r.valid ? 'Valid JSON' : 'Invalid JSON', explanation: r.valid ? 'JSON syntax is valid.' : r.error!, technicalDetails: [], warnings, errors: r.valid ? [] : [r.error!], meta: {} };
      }
      case 'xml-format':
        return { success: true, output: formatXml(input), explanation: 'Formatted XML with indentation.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'url-parse':
        return { success: true, output: parseUrl(input), explanation: 'URL broken down into components.', technicalDetails: [], warnings, errors: [], meta: {} };
      case 'jwt-inspect': {
        const parts = input.split('.');
        if (parts.length !== 3) throw new Error('JWT must have 3 parts separated by dots');
        const b64url = (s: string) => {
          let s2 = s.replace(/-/g, '+').replace(/_/g, '/');
          while (s2.length % 4) s2 += '=';
          return decodeURIComponent(escape(atob(s2)));
        };
        const header = JSON.parse(b64url(parts[0]));
        const payload = JSON.parse(b64url(parts[1]));
        const out = `Header:\n${JSON.stringify(header, null, 2)}\n\nPayload:\n${JSON.stringify(payload, null, 2)}\n\nSignature: ${parts[2].slice(0, 20)}...`;
        return { success: true, output: out, explanation: 'Decoded JWT header and payload (signature not verified).', technicalDetails: [], warnings: ['Signature is not verified. Do not trust contents without verification.'], errors: [], meta: {} };
      }
      case 'http-status':
        return { success: true, output: Object.entries(STATUS_CODES).map(([c, m]) => `${c} ${m}`).join('\n'), explanation: 'Common HTTP status code reference.', technicalDetails: [], warnings, errors: [], meta: {} };
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown web tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
