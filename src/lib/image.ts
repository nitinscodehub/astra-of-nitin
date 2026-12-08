import type { ToolResult } from '@/types';
import * as ExifReader from 'exifreader';

export interface ImageInfo {
  width: number;
  height: number;
  type: string;
  size: number;
}

export function loadImageFromBuffer(buffer: ArrayBuffer): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

export async function getImageDimensions(buffer: ArrayBuffer): Promise<ImageInfo> {
  const img = await loadImageFromBuffer(buffer);
  return { width: img.naturalWidth, height: img.naturalHeight, type: 'image', size: buffer.byteLength };
}

export async function extractExif(buffer: ArrayBuffer): Promise<Record<string, any>> {
  try {
    const tags = await ExifReader.load(buffer);
    const result: Record<string, any> = {};
    for (const [tag, val] of Object.entries(tags)) {
      result[tag] = val.description ?? val.value;
    }
    return result;
  } catch (e) {
    throw new Error('No EXIF metadata found or unable to parse');
  }
}

export function runImageTool(
  toolId: string,
  input: ArrayBuffer,
): ToolResult | Promise<ToolResult> {
  try {
    switch (toolId) {
      case 'image-info': {
        return getImageDimensions(input).then((info) => ({
          success: true,
          output: `${info.width} x ${info.height}`,
          explanation: 'Image dimensions in pixels.',
          technicalDetails: [`Width: ${info.width}`, `Height: ${info.height}`, `Size: ${info.size} bytes`, `Type: ${info.type}`],
          warnings: [], errors: [], meta: {},
        }));
      }
      case 'exif-extract': {
        return extractExif(input).then((tags) => {
          const lines = Object.entries(tags).map(([k, v]) => `${k}: ${v}`);
          return {
            success: true,
            output: lines.join('\n') || '(no EXIF tags found)',
            explanation: 'EXIF metadata extracted from the image. May include camera model, GPS coordinates, timestamps, and software used.',
            technicalDetails: [`Tag count: ${lines.length}`],
            warnings: [], errors: [], meta: {},
          };
        });
      }
      case 'header-inspect': {
        const bytes = new Uint8Array(input, 0, 32);
        const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(' ');
        return { success: true, output: hex, explanation: 'First 32 bytes (file header / magic bytes) of the image.', technicalDetails: [], warnings: [], errors: [], meta: {} };
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [`Unknown image tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [e.message || 'Processing error'], meta: {} };
  }
}
