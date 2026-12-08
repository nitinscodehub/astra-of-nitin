import type { ToolResult } from '@/types';

export async function decodeAudio(buffer: ArrayBuffer): Promise<AudioBuffer> {
  const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
  return ac.decodeAudioData(buffer);
}

export async function getAudioInfo(buffer: ArrayBuffer): Promise<{
  duration: number;
  sampleRate: number;
  channels: number;
  length: number;
}> {
  const ab = await decodeAudio(buffer);
  return {
    duration: ab.duration,
    sampleRate: ab.sampleRate,
    channels: ab.numberOfChannels,
    length: ab.length,
  };
}

export function getWaveformData(buffer: ArrayBuffer): Promise<{
  left: number[];
  right: number[];
  sampleRate: number;
}> {
  return new Promise((resolve, reject) => {
    const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
    ac.decodeAudioData(buffer, (ab) => {
      const ch0 = ab.getChannelData(0);
      const ch1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : ch0;
      resolve({ left: Array.from(ch0), right: Array.from(ch1), sampleRate: ab.sampleRate });
      ac.close();
    }, reject);
  });
}

export function getSpectrumData(buffer: ArrayBuffer): Promise<{ freqs: number[]; magnitudes: number[] }> {
  return new Promise((resolve, reject) => {
    const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
    ac.decodeAudioData(buffer, (ab) => {
      const ch = ab.getChannelData(0);
      const N = ch.length;
      // Simple DFT (Goertzel-ish) over frequency bins for visualization
      const bins = 256;
      const freqs: number[] = [];
      const magnitudes: number[] = [];
      const nyquist = ab.sampleRate / 2;
      for (let b = 0; b < bins; b++) {
        const f = (nyquist * b) / bins;
        let re = 0, im = 0;
        for (let i = 0; i < N; i++) {
          const ang = (2 * Math.PI * f * i) / ab.sampleRate;
          re += ch[i] * Math.cos(ang);
          im -= ch[i] * Math.sin(ang);
        }
        const mag = Math.sqrt(re * re + im * im) / N;
        freqs.push(f);
        magnitudes.push(mag);
      }
      resolve({ freqs, magnitudes });
      ac.close();
    }, reject);
  });
}

export async function runAudioTool(
  toolId: string,
  input: ArrayBuffer,
): Promise<ToolResult> {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'audio-info': {
        const info = await getAudioInfo(input);
        const minutes = Math.floor(info.duration / 60);
        const seconds = Math.floor(info.duration % 60);
        return {
          success: true,
          output: `${minutes}:${seconds.toString().padStart(2, '0')}`,
          explanation: 'Audio file metadata decoded via Web Audio API.',
          technicalDetails: [
            `Duration: ${info.duration.toFixed(3)} seconds`,
            `Sample rate: ${info.sampleRate} Hz`,
            `Channels: ${info.channels}`,
            `Sample count: ${info.length}`,
          ],
          warnings, errors: [], meta: {},
        };
      }
      case 'waveform': {
        const data = await getWaveformData(input);
        const peaks = data.left.map((v, i) => Math.max(Math.abs(v), Math.abs(data.right[i])));
        const max = Math.max(...peaks);
        const normalized = peaks.map((p) => (p / max).toFixed(3)).join(',');
        return {
          success: true,
          output: `Waveform samples (normalized, first 64): ${normalized.split(',').slice(0, 64).join(',')}`,
          explanation: 'Time-domain waveform extracted. First value per channel shown for preview.',
          technicalDetails: [`Channels: 2`, `Sample rate: ${data.sampleRate} Hz`, `Total samples: ${data.left.length}`],
          warnings, errors: [], meta: {},
        };
      }
      case 'spectrum': {
        const spec = await getSpectrumData(input);
        const top = spec.magnitudes.map((m, i) => ({ f: spec.freqs[i], m })).sort((a, b) => b.m - a.m).slice(0, 5);
        const out = top.map((t) => `${t.f.toFixed(1)} Hz (${t.m.toFixed(4)})`).join('\n');
        return {
          success: true,
          output: out || '(no spectral data)',
          explanation: 'Frequency spectrum (top 5 dominant frequency bins).',
          technicalDetails: [`Bins: ${spec.freqs.length}`],
          warnings, errors: [], meta: {},
        };
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown audio tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
