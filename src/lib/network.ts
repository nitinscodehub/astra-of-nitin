import type { ToolResult } from '@/types';

const PROTOCOLS: Record<number, string> = {
  1: 'ICMP', 2: 'IGMP', 6: 'TCP', 17: 'UDP', 47: 'GRE', 50: 'ESP', 51: 'AH', 58: 'ICMPv6', 89: 'OSPF',
};

export function parsePcap(buffer: ArrayBuffer): {
  magic: string;
  version: string;
  packetCount: number;
  network: string;
  packets: Array<{ index: number; tsSec: number; tsUsec: number; capLen: number; proto?: string; src?: string; dst?: string }>;
} {
  const dv = new DataView(buffer);
  const magic = dv.getUint32(0, false);
  let littleEndian: boolean;
  let magicStr: string;
  if (magic === 0xa1b2c3d4) { littleEndian = true; magicStr = 'pcap (little-endian)'; }
  else if (magic === 0xd4c3b2a1) { littleEndian = false; magicStr = 'pcap (big-endian)'; }
  else if (magic === 0x4d3cb2a1) { throw new Error('pcapng not fully supported in offline parser'); }
  else throw new Error('Not a recognized PCAP file');

  const versionMajor = dv.getUint16(4, littleEndian);
  const versionMinor = dv.getUint16(6, littleEndian);
  const network = dv.getUint32(20, littleEndian);
  let offset = 24;
  const packets: Array<{ index: number; tsSec: number; tsUsec: number; capLen: number; proto?: string; src?: string; dst?: string }> = [];
  let idx = 0;
  while (offset + 16 <= dv.byteLength) {
    const tsSec = dv.getUint32(offset, littleEndian);
    const tsUsec = dv.getUint32(offset + 4, littleEndian);
    const capLen = dv.getUint32(offset + 8, littleEndian);
    offset += 16;
    if (offset + capLen > dv.byteLength) break;
    const pkt = new Uint8Array(buffer, offset, capLen);
    offset += capLen;
    // Attempt to parse Ethernet + IPv4 + TCP/UDP
    let proto: string | undefined;
    let src: string | undefined;
    let dst: string | undefined;
    if (capLen >= 14) {
      const ethType = (pkt[12] << 8) | pkt[13];
      if (ethType === 0x0800 && capLen >= 34) {
        const ipProto = pkt[23];
        src = [pkt[26], pkt[27], pkt[28], pkt[29]].join('.');
        dst = [pkt[30], pkt[31], pkt[32], pkt[33]].join('.');
        proto = PROTOCOLS[ipProto] || `IP proto ${ipProto}`;
      }
    }
    packets.push({ index: idx++, tsSec, tsUsec, capLen, proto, src, dst });
  }
  return { magic: magicStr, version: `${versionMajor}.${versionMinor}`, packetCount: packets.length, network: `0x${network.toString(16)}`, packets };
}

export function runNetworkTool(toolId: string, input: ArrayBuffer): ToolResult {
  const warnings: string[] = [];
  try {
    switch (toolId) {
      case 'pcap-info': {
        const info = parsePcap(input);
        const protoCount: Record<string, number> = {};
        for (const p of info.packets) if (p.proto) protoCount[p.proto] = (protoCount[p.proto] || 0) + 1;
        const protoLines = Object.entries(protoCount).map(([k, v]) => `  ${k}: ${v}`).join('\n') || '  (none detected)';
        const first = info.packets[0];
        const last = info.packets[info.packets.length - 1];
        let duration = 'N/A';
        if (first && last) {
          const d = (last.tsSec - first.tsSec) + (last.tsUsec - first.tsUsec) / 1e6;
          duration = d.toFixed(3) + ' seconds';
        }
        const output = `Magic: ${info.magic}\nVersion: ${info.version}\nNetwork link type: ${info.network}\nPacket count: ${info.packetCount}\nCapture duration: ${duration}\n\nProtocol distribution:\n${protoLines}\n\nFirst packet: ${first ? `ts=${first.tsSec}.${first.tsUsec}, caplen=${first.capLen}, proto=${first.proto ?? '?'}, ${first.src ?? '?'} -> ${first.dst ?? '?'}` : 'none'}`;
        return { success: true, output, explanation: 'Offline PCAP capture summary. Protocol detection covers Ethernet/IPv4 only.', technicalDetails: [], warnings: ['Deep packet inspection is not performed; use Wireshark for full analysis.'], errors: [], meta: {} };
      }
      default:
        return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [`Unknown network tool: ${toolId}`], meta: {} };
    }
  } catch (e: any) {
    return { success: false, output: '', explanation: '', technicalDetails: [], warnings, errors: [e.message || 'Processing error'], meta: {} };
  }
}
