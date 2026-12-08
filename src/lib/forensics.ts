import type { ToolResult } from '@/types';
import JSZip from 'jszip';

export function hexView(buffer: ArrayBuffer, bytesPerLine = 16): { lines: Array<{ offset: number; hex: string; ascii: string }> } {
  const bytes = new Uint8Array(buffer);
  const lines = [];
  for (let i = 0; i < bytes.length; i += bytesPerLine) {
    const chunk = bytes.slice(i, i + bytesPerLine);
    const hex = Array.from(chunk).map((b) => b.toString(16).padStart(2, '0')).join(' ');
    const ascii = Array.from(chunk)
      .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.'))
      .join('');
    lines.push({ offset: i, hex, ascii });
  }
  return { lines };
}

export function printableText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let current = '';
  const results: string[] = [];
  const flush = () => {
    if (current.length >= 4) results.push(current);
    current = '';
  };
  for (const b of bytes) {
    if (b >= 32 && b < 127) {
      current += String.fromCharCode(b);
    } else {
      flush();
    }
  }
  flush();
  return results.join('\n');
}

export async function checksum(buffer: ArrayBuffer, algorithm: 'SHA-256' | 'SHA-512' | 'SHA-1' = 'SHA-256'): Promise<string> {
  const hashBuffer = await crypto.subtle.digest(algorithm, buffer);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function archiveList(buffer: ArrayBuffer): Promise<{ files: Array<{ name: string; size: number }>; count: number }> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const files: Array<{ name: string; size: number }> = [];
    for (const [relPath, file] of Object.entries(zip.files)) {
      if (file.dir) continue;
      const data = await file.async('uint8array');
      files.push({ name: relPath, size: data.length });
    }
    return { files, count: files.length };
  } catch (e) {
    throw new Error('Not a valid ZIP archive or archive could not be read');
  }
}

export function timestampConvert(value: string): string {
  const n = Number(value);
  if (Number.isNaN(n)) throw new Error('Invalid timestamp');
  if (n > 1_000_000_000 && n < 2_000_000_000) {
    // seconds
    const d = new Date(n * 1000);
    return `Seconds: ${n}\nDate (UTC): ${d.toUTCString()}\nDate (local): ${d.toLocaleString()}`;
  }
  if (n > 1_000_000_000_000 && n < 2_000_000_000_000) {
    // milliseconds
    const d = new Date(n);
    return `Milliseconds: ${n}\nDate (UTC): ${d.toUTCString()}\nDate (local): ${d.toLocaleString()}`;
  }
  return `Value: ${n} (not recognized as a standard Unix timestamp)`;
}

export function runForensicsTool(
  toolId: string,
  input: string | ArrayBuffer,
  extra?: Record<string, any>,
): ToolResult | Promise<ToolResult> {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'hex-view': {
        const buf = input as ArrayBuffer;
        const { lines } = hexView(buf);
        const output = lines.map((l) => `${l.offset.toString(16).padStart(6, '0')}  ${l.hex}  |${l.ascii}|`).join('\n');
        return { success: true, output, explanation: 'Hexadecimal view of the file contents. Left: byte offset, Middle: hex bytes, Right: printable ASCII.', technicalDetails: [`Bytes per line: 16`, `Total bytes: ${buf.byteLength}`], warnings, errors: [], meta: {} };
      }
      case 'printable-text': {
        const buf = input as ArrayBuffer;
        const text = printableText(buf);
        return { success: true, output: text || '(no printable strings found)', explanation: 'Extracted printable ASCII strings (length >= 4). Often reveals embedded keys, URLs, or metadata.', technicalDetails: [], warnings, errors: [], meta: {} };
      }
      case 'checksum': {
        const buf = input as ArrayBuffer;
        const algo = (extra?.algorithm as any) || 'SHA-256';
        return checksum(buf, algo as any).then((hash) => ({
          success: true,
          output: hash,
          explanation: `${algo} checksum of the file. Useful for integrity verification.`,
          technicalDetails: [`Algorithm: ${algo}`, `Input size: ${buf.byteLength} bytes`],
          warnings, errors: [], meta: { algorithm: algo },
        }));
      }
      case 'archive-list': {
        const buf = input as ArrayBuffer;
        return archiveList(buf).then(({ files, count }) => ({
          success: true,
          output: files.map((f) => `${f.size.toLocaleString()} bytes  ${f.name}`).join('\n') || '(empty archive)',
          explanation: `Listed ${count} file(s) inside the archive.`,
          technicalDetails: [`Entry count: ${count}`],
          warnings, errors: [], meta: {},
        }));
      }
      case 'timestamp-convert':
        return { success: true, output: timestampConvert(input as string), explanation: 'Converts a Unix timestamp (seconds or milliseconds) to a human-readable date.', technicalDetails: [], warnings, errors: [], meta: {} };
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown forensics tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
