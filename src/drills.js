// Generated calculation exercises: endless fresh values, answers computed by the tested netcalc functions.
import { subnet, parseBase } from './netcalc.js';

const int = (a, b, r) => a + Math.floor(r() * (b - a + 1));
const pick = (a, r) => a[Math.floor(r() * a.length)];
const NAME = { 2: 'binaire', 10: 'décimal', 16: 'hexadécimal' };
const show = (n, b) => (b === 2 ? n.toString(2).padStart(8, '0') : b === 16 ? n.toString(16).toUpperCase() : String(n));

export const DRILLS = { base: 'Conversions de base', subnet: 'Sous-réseaux' };

function baseDrill(r) {
  const n = int(0, 255, r), [from, to] = pick([[10, 2], [2, 10], [10, 16], [16, 10], [2, 16], [16, 2]], r);
  const bits = show(n, 2), hi = n >> 4, lo = n & 15;
  const sum = [...bits].map((b, k) => (b === '1' ? 2 ** (7 - k) : 0)).filter(Boolean).join(' + ') || '0';
  return {
    kind: 'base', q: `Convertis ${show(n, from)} (${NAME[from]}) en ${NAME[to]}.`, answer: show(n, to),
    placeholder: to === 2 ? 'ex. 10110011' : to === 16 ? 'ex. B3' : 'ex. 179',
    check: t => parseBase(t, to) === n,
    explain: `${bits} = ${sum} = ${n}. En hexa : ${n} = ${hi} × 16 + ${lo}, soit ${show(hi, 16)}${show(lo, 16)} ; chaque groupe de 4 bits (${bits.slice(0, 4)} ${bits.slice(4)}) donne un chiffre hexa.`,
  };
}

const ASKS = [['net', "l'adresse réseau"], ['bc', "l'adresse de broadcast"], ['hosts', "le nombre d'hôtes utilisables"],
  ['mask', 'le masque (décimal pointé)'], ['first', 'la première adresse utilisable'], ['last', 'la dernière adresse utilisable']];

function subnetDrill(r) {
  const ip = [int(1, 223, r), int(0, 255, r), int(0, 255, r), int(0, 255, r)].join('.'), p = int(16, 30, r);
  const s = subnet(`${ip}/${p}`), [key, label] = pick(ASKS, r);
  return {
    kind: 'subnet', q: key === 'mask' ? `Quel est le masque d'un réseau /${p} ?` : `Pour ${ip}/${p}, donne ${label}.`,
    answer: String(s[key]), placeholder: key === 'hosts' ? 'ex. 62' : 'ex. 192.168.1.0',
    check: t => (key === 'hosts' ? parseInt(t, 10) === s.hosts : t.replace(/\s/g, '') === s[key]),
    explain: key === 'mask' ? `/${p} = ${p} bits à 1 puis ${32 - p} à 0 : ${s.maskBits} → ${s.mask}.`
      : `/${p} → masque ${s.mask}. Octet utile : le ${s.octet + 1}e, pas = 256 − ${s.maskOctet} = ${s.block}. `
      + `Réseau ${s.net}, broadcast ${s.bc}, hôtes de ${s.first} à ${s.last}, soit 2^${32 - p} − 2 = ${s.hosts}.`,
  };
}

export const makeDrill = (kind, r = Math.random) =>
  (kind === 'mix' ? pick([baseDrill, subnetDrill], r) : kind === 'base' ? baseDrill : subnetDrill)(r);
