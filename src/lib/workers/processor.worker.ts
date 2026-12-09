// Background processing worker for CPU-intensive analysis.
// Bundled into a single worker chunk via static imports (no dynamic import()).

export type ProcessRequest = {
  id: string;
  toolId: string;
  inputText: string;
  inputBuffer: ArrayBuffer | null;
  extra: Record<string, any>;
};

export type ProcessResponse = {
  id: string;
  success: boolean;
  output: string;
  explanation: string;
  technicalDetails: string[];
  warnings: string[];
  errors: string[];
  meta: Record<string, string>;
};

import { runCryptoTool, hashGenerate } from '@/lib/crypto';
import { runForensicsTool, checksum } from '@/lib/forensics';
import { runImageTool } from '@/lib/image';
import { runAudioTool } from '@/lib/audio';
import { runWebTool } from '@/lib/web';
import { runReverseTool } from '@/lib/reverse';
import { runNetworkTool } from '@/lib/network';
import { runMiscTool } from '@/lib/misc';

async function process(request: ProcessRequest): Promise<ProcessResponse> {
  const { toolId, inputText, inputBuffer, extra } = request;

  // Crypto tools (text-based)
  const cryptoTools = [
    'base64-encode', 'base64-decode', 'base32-encode', 'base32-decode',
    'base58-encode', 'base58-decode', 'hex-encode', 'hex-decode',
    'binary-encode', 'binary-decode', 'rot13', 'caesar', 'atbash',
    'morse-encode', 'morse-decode', 'url-encode', 'url-decode',
    'html-entities-encode', 'html-entities-decode', 'reverse-text',
    'frequency-analysis', 'hash-identify', 'base-convert',
  ];
  if (cryptoTools.includes(toolId)) {
    const res = await runCryptoTool(toolId, inputText, extra);
    return { id: request.id, ...res };
  }

  // Hash generate (async crypto)
  if (toolId === 'hash-generate') {
    const algo = (extra?.algorithm as string) || 'SHA-256';
    try {
      const hash = await hashGenerate(inputText, algo as any);
      return {
        id: request.id, success: true, output: hash,
        explanation: `${algo} hash of input.`,
        technicalDetails: [`Algorithm: ${algo}`], warnings: [], errors: [], meta: {},
      };
    } catch (e: any) {
      return { id: request.id, success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [e.message || 'Hash failed'], meta: {} };
    }
  }

  // Forensics tools (buffer-based)
  const forensicsTools = ['hex-view', 'printable-text', 'archive-list', 'timestamp-convert'];
  if (forensicsTools.includes(toolId)) {
    const res = await runForensicsTool(toolId, inputBuffer!, extra);
    return { id: request.id, ...res };
  }

  // Checksum (buffer)
  if (toolId === 'checksum') {
    const algo = (extra?.algorithm as string) || 'SHA-256';
    try {
      const hash = await checksum(inputBuffer!, algo as any);
      return {
        id: request.id, success: true, output: hash,
        explanation: `${algo} checksum of file.`,
        technicalDetails: [`Algorithm: ${algo}`, `Size: ${inputBuffer!.byteLength} bytes`],
        warnings: [], errors: [], meta: {},
      };
    } catch (e: any) {
      return { id: request.id, success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [e.message || 'Checksum failed'], meta: {} };
    }
  }

  // Image tools (buffer)
  const imageTools = ['image-info', 'exif-extract', 'header-inspect'];
  if (imageTools.includes(toolId)) {
    const res = await runImageTool(toolId, inputBuffer!);
    return { id: request.id, ...res };
  }

  // Audio tools (buffer)
  const audioTools = ['audio-info', 'waveform', 'spectrum'];
  if (audioTools.includes(toolId)) {
    const res = await runAudioTool(toolId, inputBuffer!);
    return { id: request.id, ...res };
  }

  // Web tools (text)
  const webTools = ['json-format', 'json-validate', 'xml-format', 'url-parse', 'jwt-inspect', 'http-status'];
  if (webTools.includes(toolId)) {
    const res = runWebTool(toolId, inputText);
    return { id: request.id, ...res };
  }

  // Reverse tools (buffer)
  const reverseTools = ['elf-inspect', 'pe-inspect'];
  if (reverseTools.includes(toolId)) {
    const res = runReverseTool(toolId, inputBuffer!);
    return { id: request.id, ...res };
  }

  // Network tools (buffer)
  const networkTools = ['pcap-info'];
  if (networkTools.includes(toolId)) {
    const res = runNetworkTool(toolId, inputBuffer!);
    return { id: request.id, ...res };
  }

  // Misc tools
  const bufferMisc = ['csv-view', 'qr-decode'];
  if (bufferMisc.includes(toolId)) {
    const res = await runMiscTool(toolId, inputBuffer as any, extra);
    return { id: request.id, ...res };
  }
  const textMisc = ['text-compare', 'text-stats', 'unicode-inspect', 'number-convert'];
  if (textMisc.includes(toolId)) {
    const res = await runMiscTool(toolId, inputText, extra);
    return { id: request.id, ...res };
  }

  return {
    id: request.id,
    success: false,
    output: '',
    explanation: '',
    technicalDetails: [],
    warnings: [],
    errors: [`Unknown tool: ${toolId}`],
    meta: {},
  };
}

self.addEventListener('message', async (e: MessageEvent<ProcessRequest & { type?: string }>) => {
  const data = e.data as ProcessRequest & { type?: string };
  if (data.type !== 'process') return;
  try {
    const result = await process(data);
    (self as any).postMessage(result);
  } catch (err: any) {
    (self as any).postMessage({
      id: data.id,
      success: false,
      output: '',
      explanation: '',
      technicalDetails: [],
      warnings: [],
      errors: [err?.message || 'Worker processing error'],
      meta: {},
    } satisfies ProcessResponse);
  }
});

export {};
