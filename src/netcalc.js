// Math behind the interactive course tools (subnet + base conversion). Pure functions, tested in quiz.test.js.

const parseIp = s => {
  const p = s.trim().split('.');
  if (p.length !== 4 || !p.every(x => /^\d{1,3}$/.test(x))) return null;
  const n = p.map(Number);
  return n.every(x => x <= 255) ? n : null;
};
const toInt = o => o.reduce((acc, x) => acc * 256 + x, 0);
const toIp = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');

// "192.168.10.77/26" or "180.35.128.0 255.255.240.0" → everything the exam asks for, or null if invalid.
export function subnet(input) {
  const m = input.trim().match(/^([\d.]+)\s*(?:\/\s*(\d{1,2})|\s+([\d.]+))$/);
  if (!m) return null;
  const ip = parseIp(m[1]);
  if (!ip) return null;
  let prefix;
  if (m[2] !== undefined) {
    prefix = +m[2];
    if (prefix > 32) return null;
  } else {
    const mk = parseIp(m[3]);
    if (!mk) return null;
    const bits = mk.map(x => x.toString(2).padStart(8, '0')).join('');
    if (!/^1*0*$/.test(bits)) return null; // a mask is ones then zeros
    prefix = bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
  }
  const size = 2 ** (32 - prefix);
  const net = Math.floor(toInt(ip) / size) * size, bc = net + size - 1;
  const mask = 2 ** 32 - size;
  const octet = Math.min(3, Math.floor(prefix / 8)); // the "interesting" octet (0-based)
  const maskOctet = Math.floor(mask / 2 ** (24 - 8 * octet)) % 256;
  const tiny = prefix >= 31;
  return {
    ip: ip.join('.'), prefix, mask: toIp(mask), net: toIp(net), bc: toIp(bc),
    first: toIp(tiny ? net : net + 1), last: toIp(tiny ? bc : bc - 1),
    hosts: tiny ? size : size - 2, octet, maskOctet, block: 256 - maskOctet, value: ip[octet],
    cls: ip[0] < 128 ? 'A' : ip[0] < 192 ? 'B' : ip[0] < 224 ? 'C' : ip[0] < 240 ? 'D' : 'E',
    maskBits: toIp(mask).split('.').map(x => (+x).toString(2).padStart(8, '0')).join('.'),
  };
}

// Parse a number written in base 2, 10 or 16 (0..65535). Returns null if invalid.
export function parseBase(text, base) {
  const t = text.trim().replace(/^0x/i, '').replace(/\s/g, '');
  const ok = { 2: /^[01]{1,16}$/, 10: /^\d{1,5}$/, 16: /^[0-9a-f]{1,4}$/i }[base];
  if (!ok.test(t)) return null;
  const n = parseInt(t, base);
  return n <= 65535 ? n : null;
}
