import type { ToolResult } from '@/types';

export function inspectElf(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(64, buffer.byteLength));
  if (bytes[0] !== 0x7f || bytes[1] !== 0x45 || bytes[2] !== 0x4c || bytes[3] !== 0x46)
    return 'Not a valid ELF file';
  const eiClass = bytes[4]; // 1 = 32-bit, 2 = 64-bit
  const eiData = bytes[5]; // 1 = little endian, 2 = big endian
  const eiVersion = bytes[6];
  const e_type = bytes[16] | (bytes[17] << 8);
  const e_machine = bytes[18] | (bytes[19] << 8);
  const typeMap: Record<number, string> = { 0: 'None', 1: 'Relocatable', 2: 'Executable', 3: 'Shared object', 4: 'Core' };
  const machineMap: Record<number, string> = { 333: 'Intel 80386 (i386)', 34404: 'x86-64 (AMD64)', 43620: 'ARM64' };
  return `ELF Header:\nClass: ${eiClass === 2 ? '64-bit' : eiClass === 1 ? '32-bit' : 'unknown'}\nData: ${eiData === 1 ? 'Little-endian' : 'Big-endian'}\nVersion: ${eiVersion}\nType: ${typeMap[e_type] ?? e_type}\nMachine: ${machineMap[e_machine] ?? e_machine}\nMagic: ${Array.from(bytes.slice(0, 16)).map((b) => b.toString(16).padStart(2, '0')).join(' ')}`;
}

export function inspectPe(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(64, buffer.byteLength));
  if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return 'Not a valid PE (MZ) file';
  // e_lfanew at offset 0x3c
  const e_lfanew = new DataView(buffer, 0).getUint32(0x3c, true);
  const dv = new DataView(buffer);
  let out = `PE Header:\nMZ signature at offset 0\nPE signature at offset: 0x${e_lfanew.toString(16)}`;
  if (e_lfanew + 24 <= dv.byteLength) {
    const sig = dv.getUint32(e_lfanew, true);
    out += `\nSignature: 0x${sig.toString(16)} (${sig === 0x00004550 ? 'PE' : 'invalid'})`;
    const machine = dv.getUint16(e_lfanew + 4, true);
    const machineMap: Record<number, string> = { 0x14c: 'x86 (i386)', 0x8664: 'x64 (AMD64)', 0xaa64: 'ARM64' };
    out += `\nMachine: ${machineMap[machine] ?? machine}`;
  }
  return out;
}

export function runReverseTool(toolId: string, input: ArrayBuffer): ToolResult {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'elf-inspect': {
        const out = inspectElf(input);
        return { success: out.startsWith('ELF Header'), output: out, explanation: 'Static ELF header inspection (no execution).', technicalDetails: [], warnings: ['Static inspection only. The binary is not executed.'], errors: [], meta: {} };
      }
      case 'pe-inspect': {
        const out = inspectPe(input);
        return { success: out.startsWith('PE Header'), output: out, explanation: 'Static PE header inspection (no execution).', technicalDetails: [], warnings: ['Static inspection only. The binary is not executed.'], errors: [], meta: {} };
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown reverse tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
