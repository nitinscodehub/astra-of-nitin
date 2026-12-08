import type { InputType, DetectedFormat } from '@/types';

// Magic byte signatures for common file types
const MAGIC_SIGNATURES: Array<{
  bytes: number[];
  type: InputType;
  mime: string;
  confidence: number;
}> = [
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], type: 'image', mime: 'image/png', confidence: 100 },
  { bytes: [0xff, 0xd8, 0xff], type: 'image', mime: 'image/jpeg', confidence: 100 },
  { bytes: [0x47, 0x49, 0x46, 0x38], type: 'image', mime: 'image/gif', confidence: 100 },
  { bytes: [0x42, 0x4d], type: 'image', mime: 'image/bmp', confidence: 100 },
  { bytes: [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50], type: 'image', mime: 'image/webp', confidence: 100 },
  { bytes: [0x50, 0x4b, 0x03, 0x04], type: 'archive', mime: 'application/zip', confidence: 95 },
  { bytes: [0x50, 0x4b, 0x05, 0x06], type: 'archive', mime: 'application/zip', confidence: 95 },
  { bytes: [0x50, 0x4b, 0x07, 0x08], type: 'archive', mime: 'application/zip', confidence: 95 },
  { bytes: [0x1f, 0x8b], type: 'archive', mime: 'application/gzip', confidence: 100 },
  { bytes: [0x42, 0x5a, 0x68], type: 'archive', mime: 'application/x-bzip2', confidence: 100 },
  { bytes: [0x7f, 0x45, 0x4c, 0x46], type: 'elf', mime: 'application/x-executable', confidence: 100 },
  { bytes: [0x4d, 0x5a], type: 'exe', mime: 'application/x-msdownload', confidence: 100 },
  { bytes: [0x25, 0x50, 0x44, 0x46], type: 'pdf', mime: 'application/pdf', confidence: 100 },
  { bytes: [0x52, 0x49, 0x46, 0x46], type: 'audio', mime: 'audio/wav', confidence: 80 }, // need WAVE check
  { bytes: [0x49, 0x44, 0x33], type: 'audio', mime: 'audio/mpeg', confidence: 90 },
  { bytes: [0xff, 0xfb], type: 'audio', mime: 'audio/mpeg', confidence: 85 },
  { bytes: [0xff, 0xf3], type: 'audio', mime: 'audio/mpeg', confidence: 85 },
  { bytes: [0xff, 0xf2], type: 'audio', mime: 'audio/mpeg', confidence: 85 },
  { bytes: [0x42, 0x4f, 0x43, 0x53], type: 'audio', mime: 'audio/flac', confidence: 95 }, // OggS actually
  { bytes: [0x4f, 0x67, 0x67, 0x53], type: 'audio', mime: 'audio/ogg', confidence: 90 },
  { bytes: [0x66, 0x4c, 0x61, 0x43], type: 'audio', mime: 'audio/flac', confidence: 100 }, // fLaC at offset 4
  { bytes: [0x3c, 0x21, 0x44, 0x4f, 0x43, 0x54, 0x59, 0x50, 0x45], type: 'html', mime: 'text/html', confidence: 95 },
  { bytes: [0x3c, 0x68, 0x74, 0x6d, 0x6c], type: 'html', mime: 'text/html', confidence: 95 },
  { bytes: [0x3c, 0x48, 0x54, 0x4d, 0x4c], type: 'html', mime: 'text/html', confidence: 95 },
  { bytes: [0x3c, 0x21, 0x45, 0x4c, 0x45, 0x4d, 0x45, 0x4e, 0x54], type: 'xml', mime: 'application/xml', confidence: 95 },
  { bytes: [0x3c, 0x3f, 0x78, 0x6d, 0x6c], type: 'xml', mime: 'application/xml', confidence: 100 },
  { bytes: [0x7b, 0x22], type: 'json', mime: 'application/json', confidence: 85 },
  { bytes: [0x7b, 0x20, 0x22], type: 'json', mime: 'application/json', confidence: 85 },
  { bytes: [0x5b, 0x22], type: 'json', mime: 'application/json', confidence: 85 },
  { bytes: [0x5b, 0x20, 0x22], type: 'json', mime: 'application/json', confidence: 85 },
];

export function getMagicBytes(buffer: ArrayBuffer, length = 16): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(length, buffer.byteLength));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');
}

export function detectFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): DetectedFormat | null {
  const bytes = new Uint8Array(buffer);
  const len = Math.min(bytes.length, 32);

  // Check magic signatures (longest first for specificity)
  const sorted = [...MAGIC_SIGNATURES].sort(
    (a, b) => b.bytes.length - a.bytes.length,
  );

  for (const sig of sorted) {
    if (len < sig.bytes.length) continue;
    let match = true;
    for (let i = 0; i < sig.bytes.length; i++) {
      if (bytes[i] !== sig.bytes[i]) {
        match = false;
        break;
      }
    }
    if (match) {
      // Special WAV check: RIFF + WAVE at offset 8
      if (sig.type === 'audio' && sig.mime === 'audio/wav') {
        if (
          len >= 12 &&
          bytes[8] === 0x57 &&
          bytes[9] === 0x41 &&
          bytes[10] === 0x56 &&
          bytes[11] === 0x45
        ) {
          return {
            type: 'audio',
            mime: 'audio/wav',
            confidence: 100,
            reason: 'RIFF/WAVE magic bytes confirmed',
            alternatives: ['archive'],
          };
        }
        continue;
      }
      // Special FLAC check: fLaC at offset 4
      if (sig.type === 'audio' && sig.mime === 'audio/flac') {
        if (
          len >= 8 &&
          bytes[4] === 0x66 &&
          bytes[5] === 0x4c &&
          bytes[6] === 0x61 &&
          bytes[7] === 0x43
        ) {
          return {
            type: 'audio',
            mime: 'audio/flac',
            confidence: 100,
            reason: 'fLaC magic bytes confirmed',
            alternatives: [],
          };
        }
        continue;
      }
      return {
        type: sig.type,
        mime: sig.mime,
        confidence: sig.confidence,
        reason: `File magic bytes matched: ${getMagicBytes(buffer, sig.bytes.length)}`,
        alternatives: [],
      };
    }
  }

  // Extension fallback
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf('.'));
  const extMap: Record<string, InputType> = {
    '.png': 'image',
    '.jpg': 'image',
    '.jpeg': 'image',
    '.gif': 'image',
    '.bmp': 'image',
    '.webp': 'image',
    '.zip': 'archive',
    '.tar': 'archive',
    '.gz': 'archive',
    '.tgz': 'archive',
    '.elf': 'elf',
    '.exe': 'exe',
    '.dll': 'exe',
    '.bin': 'exe',
    '.pdf': 'pdf',
    '.wav': 'audio',
    '.mp3': 'audio',
    '.flac': 'audio',
    '.ogg': 'audio',
    '.html': 'html',
    '.htm': 'html',
    '.xml': 'xml',
    '.json': 'json',
    '.csv': 'csv',
    '.txt': 'text',
    '.js': 'source',
    '.ts': 'source',
    '.py': 'source',
    '.c': 'source',
    '.cpp': 'source',
    '.java': 'source',
    '.pcap': 'pcap',
    '.pcapng': 'pcap',
  };
  if (ext && extMap[ext]) {
    return {
      type: extMap[ext],
      confidence: 60,
      reason: `Identified by file extension "${ext}"`,
      alternatives: [],
    };
  }

  return null;
}

const HEX_RE = /^[0-9a-fA-F]+$/;
const BIN_RE = /^[01]+$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const BASE32_RE = /^[A-Z2-7]+={0,6}$/;
const BASE58_RE = /^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/;
const HASH_RE = /^[0-9a-fA-F]{32,128}$/;
const URL_RE = /^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/i;
const TIMESTAMP_RE = /^\d{1,11}$/;

function looksLikeBase64(str: string): boolean {
  if (!BASE64_RE.test(str)) return false;
  if (str.length % 4 !== 0) return false;
  try {
    const decoded = atob(str);
    const reEncoded = btoa(decoded);
    return reEncoded === str;
  } catch {
    return false;
  }
}

export function detectFromText(
  text: string,
): { type: InputType; confidence: number; reason: string } {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { type: 'text', confidence: 100, reason: 'Empty input' };
  }

  // Hash detection
  if (HASH_RE.test(trimmed)) {
    return {
      type: 'hash',
      confidence: 85,
      reason: 'String matches common cryptographic hash length (md5/sha1/sha256/sha512)',
    };
  }

  // Base58 (Bitcoin addresses etc.)
  if (BASE58_RE.test(trimmed) && trimmed.length > 20) {
    return {
      type: 'base58',
      confidence: 75,
      reason: 'String matches Base58 character set',
    };
  }

  // Base32
  if (BASE32_RE.test(trimmed) && trimmed.length > 8) {
    return {
      type: 'base32',
      confidence: 75,
      reason: 'String matches Base32 character set',
    };
  }

  // Base64
  if (looksLikeBase64(trimmed)) {
    return {
      type: 'base64',
      confidence: 80,
      reason: 'String matches Base64 encoding pattern and round-trips cleanly',
    };
  }

  // Hexadecimal
  if (HEX_RE.test(trimmed) && trimmed.length > 4 && trimmed.length % 2 === 0) {
    return {
      type: 'hex',
      confidence: 75,
      reason: 'String consists entirely of hexadecimal digits',
    };
  }

  // Binary
  if (BIN_RE.test(trimmed) && trimmed.length > 8 && trimmed.length % 8 === 0) {
    return {
      type: 'binary',
      confidence: 75,
      reason: 'String consists entirely of binary digits (0/1), byte-aligned',
    };
  }

  // URL
  if (URL_RE.test(trimmed)) {
    return { type: 'url', confidence: 90, reason: 'String matches a URL pattern' };
  }

  // JSON
  if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && trimmed.length > 2) {
    try {
      JSON.parse(trimmed);
      return { type: 'json', confidence: 90, reason: 'Valid JSON syntax' };
    } catch {
      // not valid json
    }
  }

  // XML
  if (
    (trimmed.startsWith('<?xml') || trimmed.startsWith('<')) &&
    trimmed.includes('>')
  ) {
    return { type: 'xml', confidence: 70, reason: 'String appears to contain XML/HTML markup' };
  }

  // HTML
  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return { type: 'html', confidence: 60, reason: 'String contains HTML-like tags' };
  }

  // Timestamp (10-digit Unix epoch)
  if (TIMESTAMP_RE.test(trimmed)) {
    const n = Number(trimmed);
    if (n > 1_000_000_000 && n < 2_000_000_000) {
      return { type: 'timestamp', confidence: 70, reason: 'Value fits a Unix timestamp range' };
    }
  }

  return { type: 'text', confidence: 100, reason: 'Plain text input' };
}

export function detectInput(
  buffer: ArrayBuffer | null,
  fileName: string,
  text: string,
): DetectedFormat {
  if (buffer) {
    const fromBuffer = detectFromBuffer(buffer, fileName);
    if (fromBuffer) {
      // Cross-check with text heuristics for text-like files
      const fromText = detectFromText(text);
      if (fromBuffer.type === 'text' || fromBuffer.type === 'unknown') {
        return {
          ...fromBuffer,
          alternatives: fromText.type !== fromBuffer.type ? [fromText.type] : [],
        };
      }
      return fromBuffer;
    }
  }

  const fromText = detectFromText(text);
  return {
    type: fromText.type,
    confidence: fromText.confidence,
    reason: fromText.reason,
    alternatives: [],
    mime: undefined,
  };
}

export function getCompatibleOperations(type: InputType): string[] {
  const compatibility: Record<InputType, string[]> = {
    text: ['base64-encode', 'base64-decode', 'hex-encode', 'hex-decode', 'binary-encode', 'binary-decode', 'rot13', 'caesar', 'atbash', 'morse-encode', 'morse-decode', 'url-encode', 'url-decode', 'html-entities-encode', 'html-entities-decode', 'reverse-text', 'frequency-analysis', 'hash-generate', 'hash-identify', 'base-convert', 'json-validate', 'xml-format', 'csv-view', 'regex-test', 'text-compare', 'text-stats', 'timestamp-convert', 'number-convert'],
    base64: ['base64-decode', 'base64-encode', 'hex-encode', 'hex-decode', 'hash-generate'],
    base32: ['base32-decode', 'base32-encode'],
    base58: ['base58-decode', 'base58-encode'],
    hex: ['hex-decode', 'hex-encode', 'binary-encode', 'binary-decode', 'ascii-decode', 'hash-identify', 'base-convert'],
    binary: ['binary-decode', 'binary-encode', 'hex-encode'],
    ascii: ['ascii-encode', 'ascii-decode'],
    unicode: ['unicode-inspect'],
    url: ['url-decode', 'url-encode', 'url-parse'],
    html: ['html-format', 'html-entities-decode', 'html-entities-encode'],
    xml: ['xml-format'],
    json: ['json-validate', 'json-format'],
    csv: ['csv-view'],
    image: ['exif-extract', 'image-info', 'rgb-channels', 'histogram', 'qr-decode', 'image-compare', 'header-inspect', 'metadata-export'],
    audio: ['audio-info', 'waveform', 'spectrum', 'spectrogram'],
    pdf: ['pdf-info'],
    archive: ['archive-list', 'checksum'],
    elf: ['elf-inspect', 'printable-text', 'hex-view', 'checksum'],
    exe: ['pe-inspect', 'printable-text', 'hex-view', 'checksum'],
    pcap: ['pcap-info'],
    source: ['source-format'],
    hash: ['hash-identify'],
    timestamp: ['timestamp-convert'],
    unknown: ['text-stats'],
  };
  return compatibility[type] || [];
}
