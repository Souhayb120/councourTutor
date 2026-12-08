import { Fragment, useEffect, useRef, useState } from 'react';
import { LESSONS, questionsFor } from './lessons.js';
import { subnet, parseBase } from './netcalc.js';

// **bold** and `code` inside lesson text, rendered as elements (never as HTML).
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((s, i) =>
    s.startsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong>
      : s.startsWith('`') ? <code key={i}>{s.slice(1, -1)}</code>
        : <Fragment key={i}>{s}</Fragment>);
}

const TOOLS = { binary: BinaryTool, subnet: SubnetTool, chmod: ChmodTool };

export function LessonBody({ lesson }) {
  return lesson.body.map((b, i) => {
    if (b.h) return <h2 key={i}>{b.h}</h2>;
    if (b.p) return <p key={i}><Rich text={b.p} /></p>;
    if (b.steps) return <ol key={i} className="steps">{b.steps.map((s, k) => <li key={k}><Rich text={s} /></li>)}</ol>;
    if (b.code) return <pre key={i}>{b.code}</pre>;
    if (b.tip) return <aside key={i} className="callout tip"><b>Astuce concours</b><Rich text={b.tip} /></aside>;
    if (b.trap) return <aside key={i} className="callout trap"><b>Piège fréquent</b><Rich text={b.trap} /></aside>;
    if (b.tool) { const T = TOOLS[b.tool]; return <T key={i} />; }
    if (b.table) return <div key={i} className="tablewrap"><table>
      <thead><tr>{b.table[0].map((c, k) => <th key={k}><Rich text={c} /></th>)}</tr></thead>
      <tbody>{b.table.slice(1).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Rich text={c} /></td>)}</tr>)}</tbody>
    </table></div>;
    return null;
  });
}

/* ---------- interactive tools ---------- */

function BinaryTool() {
  const [n, setN] = useState(34);
  const [edit, setEdit] = useState(null); // {base, text} while the user types an invalid/partial value
  const bits = n > 255 ? 16 : 8;
  const weights = Array.from({ length: bits }, (_, k) => 2 ** (bits - 1 - k));
  const on = weights.filter(w => n & w);
  const field = (base, label, value) => {
    const text = edit?.base === base ? edit.text : value;
    return <label className="tfield"><span>{label}</span>
      <input value={text} inputMode={base === 16 ? 'text' : 'numeric'} spellCheck="false"
        aria-invalid={edit?.base === base}
        onChange={e => { const v = parseBase(e.target.value, base); if (v === null) setEdit({ base, text: e.target.value }); else { setN(v); setEdit(null); } }} />
    </label>;
  };
  return <div className="tool">
    <div className="tool-title">Convertisseur interactif <small>tape dans n'importe quel champ (0 à 65 535)</small></div>
    <div className="tfields">
      {field(10, 'Décimal', String(n))}
      {field(2, 'Binaire', n.toString(2))}
      {field(16, 'Hexa', n.toString(16).toUpperCase())}
    </div>
    <div className="bitgrid" style={{ gridTemplateColumns: `repeat(${bits}, minmax(0, 1fr))` }}>
      {weights.map(w => <button key={w} className={n & w ? 'bit on' : 'bit'} onClick={() => { setN(n ^ w); setEdit(null); }}
        aria-label={`bit de poids ${w}`}><small>{w}</small>{n & w ? 1 : 0}</button>)}
    </div>
    <p className="tool-out">{on.length ? `${on.join(' + ')} = ${n}` : '0'} · clique sur un bit pour l'allumer</p>
  </div>;
}

function SubnetTool() {
  const [text, setText] = useState('192.168.10.77/26');
  const r = subnet(text);
  const start = r && Math.floor(r.value / r.block) * r.block;
  const multiples = r && Array.from({ length: Math.min(256 / r.block, 6) }, (_, k) => k * r.block);
  const octetName = ['1er', '2e', '3e', '4e'];
  return <div className="tool">
    <div className="tool-title">Calculateur de sous-réseau <small>ex : 192.168.10.77/26 ou 180.35.128.0 255.255.240.0</small></div>
    <input className="tinput" value={text} onChange={e => setText(e.target.value)} spellCheck="false" aria-label="Adresse IP et masque" />
    {!r ? <p className="tool-out bad">Écris une IP puis /préfixe ou un masque valide.</p> : <>
      <div className="results">
        {[['Classe', r.cls], ['Masque', `${r.mask} (/${r.prefix})`], ['Réseau', r.net], ['Broadcast', r.bc],
          ['1er hôte', r.first], ['Dernier hôte', r.last], ['Hôtes', r.hosts.toLocaleString('fr-FR')]]
          .map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
      </div>
      <ol className="steps">
        <li>/{r.prefix} → <code>{r.maskBits}</code> → masque <strong>{r.mask}</strong>.</li>
        {r.block === 256
          ? <li>Le masque finit pile sur un octet : le {octetName[r.octet]} octet est entièrement pour les hôtes.</li>
          : <li>Octet intéressant : le {octetName[r.octet]} (valeur {r.maskOctet}). Nombre magique = 256 − {r.maskOctet} = <strong>{r.block}</strong>.</li>}
        {r.block < 256 && <li>Multiples de {r.block} : {multiples.join(', ')}{256 / r.block > 6 ? ', …' : ''} → ton octet {r.value} est entre <strong>{start}</strong> et <strong>{start + r.block - 1}</strong>.</li>}
        <li>Réseau = <strong>{r.net}</strong>, broadcast = <strong>{r.bc}</strong>.</li>
        <li>Hôtes = 2^{32 - r.prefix}{r.prefix < 31 ? ' − 2' : ''} = <strong>{r.hosts.toLocaleString('fr-FR')}</strong>.</li>
      </ol>
    </>}
  </div>;
}

function ChmodTool() {
  const [m, setM] = useState([7, 5, 4]);
  const who = ['Propriétaire', 'Groupe', 'Autres'], perms = [['r', 4], ['w', 2], ['x', 1]];
  return <div className="tool">
    <div className="tool-title">Calculateur chmod <small>coche les droits</small></div>
    <div className="chmod">{who.map((w, i) => <div key={w}><span>{w}</span>
      {perms.map(([p, v]) => <label key={p}><input type="checkbox" checked={!!(m[i] & v)}
        onChange={() => setM(m.map((x, k) => (k === i ? x ^ v : x)))} />{p}</label>)}
      <b>{m[i]}</b></div>)}
    </div>
    <p className="tool-out"><code>chmod {m.join('')}</code> = {m.map(d => perms.map(([p, v]) => (d & v ? p : '-')).join('')).join(' ')}</p>
  </div>;
}

/* ---------- pages ---------- */

export function Courses({ cats, read, open }) {
  const done = LESSONS.filter(l => read[l.id]).length;
  return <section>
    <div className="top band"><div className="wrap">
      <h1>Cours express</h1>
      <p>Des fiches de 2 à 6 minutes sur les notions qui reviennent dans les QCM, avec des outils pour t'exercer. Bloqué sur une question ? Le bouton « Revoir le cours » t'amène ici.</p>
      <div className="readbar"><i style={{ width: `${done / LESSONS.length * 100}%` }} /></div>
      <p className="note">{done} / {LESSONS.length} fiches lues</p>
    </div></div>
    <div className="band"><div className="wrap">
      {cats.filter(c => LESSONS.some(l => l.cat === c.id)).map(c => <div key={c.id} className="cgroup">
        <h2>{c.name}</h2>
        <div className="cgrid">{LESSONS.filter(l => l.cat === c.id).map(l =>
          <button key={l.id} className={`lcard${read[l.id] ? ' read' : ''}`} onClick={() => open(l.id)}>
            <b>{l.title}</b><span>{l.summary}</span>
            <small>{l.min} min{l.tool ? ' · outil interactif' : ''}{read[l.id] ? ' · lu ✓' : ''}</small>
          </button>)}
        </div>
      </div>)}
    </div></div>
  </section>;
}

export function LessonPage({ id, cats, all, open, back, practise, markRead }) {
  const i = LESSONS.findIndex(l => l.id === id), lesson = LESSONS[i];
  // a lesson counts as read (and is celebrated) once its end comes into view
  const endRef = useRef(null), mark = useRef(markRead);
  mark.current = markRead;
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { mark.current(lesson.id); io.disconnect(); } });
    io.observe(el);
    return () => io.disconnect();
  }, [lesson]);
  if (!lesson) return <p className="band">Fiche introuvable. <button className="back" onClick={back}>← Cours</button></p>;
  const qs = questionsFor(lesson, all);
  const cat = cats.find(c => c.id === lesson.cat);
  const prev = LESSONS[i - 1], next = LESSONS[i + 1];
  return <article className="band lesson">
    <button className="back" onClick={back}>← Tous les cours</button>
    <div className="qcat">{cat?.name} · {lesson.min} min de lecture</div>
    <h1>{lesson.title}</h1>
    <p className="lead">{lesson.summary}</p>
    <LessonBody lesson={lesson} />
    <div className="practice" ref={endRef}>
      <div><b>Prêt ?</b><span>{qs.length} questions de concours sur ce sujet, corrigées une par une.</span></div>
      <button className="go" onClick={() => practise(lesson, qs)}>S'entraîner</button>
    </div>
    <nav className="pager">
      {prev ? <button onClick={() => open(prev.id)}><small>← Précédent</small>{prev.title}</button> : <span />}
      {next && <button className="nx" onClick={() => open(next.id)}><small>Suivant →</small>{next.title}</button>}
    </nav>
  </article>;
}

// Lesson shown beside a quiz, so a review never loses the run in progress.
export function LessonDrawer({ lesson, onClose }) {
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return <div className="drawer-bg" onClick={onClose}>
    <aside className="drawer lesson" role="dialog" aria-modal="true" aria-label={lesson.title} onClick={e => e.stopPropagation()}>
      <button className="back" onClick={onClose} autoFocus>Fermer ✕</button>
      <h1>{lesson.title}</h1>
      <p className="lead">{lesson.summary}</p>
      <LessonBody lesson={lesson} />
      <button className="go" onClick={onClose}>Retour à la question</button>
    </aside>
  </div>;
}
