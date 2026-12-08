import type { ToolResult } from '@/types';
import jsQR from 'jsqr';
import * as XLSX from 'xlsx';

export function runMiscTool(toolId: string, input: string | ArrayBuffer, extra?: Record<string, any>): ToolResult | Promise<ToolResult> {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'csv-view': {
        const buf = input as ArrayBuffer;
        try {
          const wb = XLSX.read(buf, { type: 'array' });
          const firstSheet = wb.SheetNames[0];
          const ws = wb.Sheets[firstSheet];
          const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];
          if (data.length === 0) return { success: true, output: '(empty CSV)', explanation: 'CSV parsed but no rows found.', technicalDetails: [], warnings, errors: [], meta: {} };
          const header = data[0] as string[];
          const rows = data.slice(1);
          const lines = rows.map((row: any[]) => row.map((c, i) => `${header[i] ?? 'col'}: ${c ?? ''}`).join(' | '));
          return { success: true, output: lines.join('\n'), explanation: `Parsed CSV (first sheet: ${firstSheet}) — ${rows.length} row(s), ${header.length} column(s).`, technicalDetails: [], warnings, errors: [], meta: {} };
        } catch (e) {
          throw new Error('Failed to parse CSV/XLSX');
        }
      }
      case 'text-compare': {
        const b = (extra?.inputB ?? '').toString();
        const a = input as string;
        const linesA = a.split('\n');
        const linesB = b.split('\n');
        const out: string[] = [];
        const max = Math.max(linesA.length, linesB.length);
        for (let i = 0; i < max; i++) {
          const la = linesA[i] ?? '';
          const lb = linesB[i] ?? '';
          if (la === lb) out.push(`  ${la}`);
          else out.push(`- ${la}\n+ ${lb}`);
        }
        return { success: true, output: out.join('\n') || '(identical)', explanation: 'Line-by-line text comparison (- = left only, + = right only).', technicalDetails: [], warnings, errors: [], meta: {} };
      }
      case 'text-stats': {
        const s = input as string;
        const words = s.trim() ? s.trim().split(/\s+/).length : 0;
        const lines = s.split('\n').length;
        const chars = s.length;
        const charsNoSpace = s.replace(/\s/g, '').length;
        return { success: true, output: `Characters: ${chars}\nCharacters (no spaces): ${charsNoSpace}\nWords: ${words}\nLines: ${lines}`, explanation: 'Basic text statistics.', technicalDetails: [], warnings, errors: [], meta: {} };
      }
      case 'unicode-inspect': {
        const s = input as string;
        const lines = Array.from(s).map((c, i) => `${i}: U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}  ${c}`);
        return { success: true, output: lines.join('\n'), explanation: 'Unicode code point inspector for each character.', technicalDetails: [], warnings, errors: [], meta: {} };
      }
      case 'number-convert': {
        const val = (input as string).trim();
        const from = Number(extra?.fromBase ?? 10);
        const to = Number(extra?.toBase ?? 10);
        const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const decimal = parseInt(val, from);
        if (Number.isNaN(decimal)) throw new Error(`Invalid input for base ${from}`);
        if (to === 10) return { success: true, output: String(decimal), explanation: `Converted ${val} (base ${from}) to decimal.`, technicalDetails: [], warnings, errors: [], meta: {} };
        let n = Math.abs(decimal), out = '';
        if (n === 0) out = '0';
        while (n > 0) { out = digits[n % to] + out; n = Math.floor(n / to); }
        return { success: true, output: (decimal < 0 ? '-' : '') + out, explanation: `Converted ${val} (base ${from}) to base ${to}.`, technicalDetails: [], warnings, errors: [], meta: {} };
      }
      case 'qr-decode': {
        const buf = input as ArrayBuffer;
        return new Promise<ToolResult>((resolve) => {
          const img = new Image();
          const url = URL.createObjectURL(new Blob([buf]));
          img.onload = () => {
            URL.revokeObjectURL(url);
            try {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d')!;
              ctx.drawImage(img, 0, 0);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height);
              resolve({ success: !!code, output: code ? code.data : '(no QR code found)', explanation: code ? 'QR code decoded successfully.' : 'No QR code detected in the image.', technicalDetails: [], warnings: [], errors: code ? [] : ['No QR code detected'], meta: {} });
            } catch (e: any) {
              resolve({ success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [e.message || 'QR decode failed'], meta: {} });
            }
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve({ success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: ['Failed to load image for QR decoding'], meta: {} });
          };
          img.src = url;
        });
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown misc tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
