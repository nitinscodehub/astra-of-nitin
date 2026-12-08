import { describe, it, expect } from 'vitest';
import { runNetworkTool } from '@/lib/network';

function buildPcap(packets: any[]): ArrayBuffer {
  const total = 24 + packets.reduce((s, p) => s + 16 + p.data.byteLength, 0);
  const dv = new DataView(new ArrayBuffer(total));
  dv.setUint32(0, 0xa1b2c3d4, false); // magic written big-endian so big-endian read yields 0xa1b2c3d4
  dv.setUint16(4, 2, true);
  dv.setUint16(6, 4, true);
  dv.setInt32(8, 0, true);
  dv.setUint32(12, 0, true);
  dv.setUint32(16, 65535, true);
  dv.setUint32(20, 1, true); // linktype Ethernet
  let off = 24;
  for (const p of packets) {
    dv.setUint32(off, p.tsSec, true);
    dv.setUint32(off + 4, p.tsUsec, true);
    dv.setUint32(off + 8, p.data.byteLength, true);
    dv.setUint32(off + 12, p.data.byteLength, true);
    off += 16;
    new Uint8Array(dv.buffer, off, p.data.byteLength).set(p.data);
    off += p.data.byteLength;
  }
  return dv.buffer;
}

const ethIpTcp = new Uint8Array([
  0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x08, 0x00,
  0x45, 0x00, 0x00, 0x1c, 0x00, 0x01, 0x00, 0x00, 0x40, 0x06, 0x00, 0x00,
  0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
  0x00, 0x14, 0x00, 0x50, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x50, 0x02, 0x71, 0x10, 0x00, 0x00, 0x00, 0x00,
]);

describe('PCAP', () => {
  it('parses capture summary', () => {
    const pcap = buildPcap([{ tsSec: 1700000000, tsUsec: 0, data: ethIpTcp }]);
    const r = runNetworkTool('pcap-info', pcap);
    expect(r.success).toBe(true);
    expect(r.output).toContain('Packet count: 1');
    expect(r.output).toContain('TCP');
  });
});
