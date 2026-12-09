import { useEffect, useState } from 'react';
import { ECRIT } from './ecrit.js';

// Your drafts and self-marking, kept in this browser like the rest of the progress.
const KEY = 'qcm-ecrit';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const total = e => e.parts.reduce((t, p) => t + p.check.length, 0);
const scoreOf = (e, saved) => e.parts.reduce((t, p, k) => t + (saved[`${e.id}.${k}`]?.checks || []).filter(Boolean).length, 0);

export function EcritList({ open, back }) {
  const saved = load();
  return <section className="band"><div className="res">
    <button className="back" onClick={back}>← Retour</button>
    <h1>Épreuve écrite</h1>
    <p className="note">Beaucoup de concours ajoutent au QCM des questions à rédiger : requêtes SQL, MCD → MLD, algorithmes, plan d'adressage, classes Java.
      Écris ta réponse, puis compare avec le corrigé et coche ce que tu as bien fait, comme un correcteur.</p>
    <div className="cgrid">{ECRIT.map(e => {
      const s = scoreOf(e, saved), t = total(e);
      return <button key={e.id} className={`lcard${s ? ' read' : ''}`} onClick={() => open(e.id)}>
        <b>{e.title}</b><span>{e.parts.length} question{e.parts.length > 1 ? 's' : ''} · environ {e.min} min</span>
        <small>{e.cat}{s ? ` · ${s}/${t} critères` : ''}</small>
      </button>;
    })}</div>
  </div></section>;
}

export function EcritPage({ id, back, celebrate }) {
  const e = ECRIT.find(x => x.id === id);
  const [saved, setSaved] = useState(load);
  const [shown, setShown] = useState({});
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* storage unavailable */ } }, [saved]);
  if (!e) return <p className="band">Exercice introuvable. <button className="back" onClick={back}>← Épreuve écrite</button></p>;

  const key = k => `${e.id}.${k}`;
  const put = (k, patch) => setSaved(s => ({ ...s, [key(k)]: { ...s[key(k)], ...patch } }));
  const toggle = (k, c, n) => {
    const checks = [...(saved[key(k)]?.checks || Array(n).fill(false))];
    checks[c] = !checks[c];
    put(k, { checks });
    if (checks.every(Boolean)) celebrate('Question parfaite, comme le corrigé !');
  };
  const s = scoreOf(e, saved), t = total(e);

  return <article className="band lesson ecrit">
    <button className="back" onClick={back}>← Épreuve écrite</button>
    <div className="qcat">{e.cat} · environ {e.min} min · {s}/{t} critères validés</div>
    <h1>{e.title}</h1>
    <p className="lead">{e.context}</p>
    {e.schema && <pre>{e.schema}</pre>}
    {e.parts.map((p, k) => {
      const mine = saved[key(k)] || {}, open = shown[k];
      return <section key={k} className="epart">
        <h2>{k + 1}. {p.q}</h2>
        <textarea value={mine.text || ''} onChange={ev => put(k, { text: ev.target.value })} rows={p.sql || p.text.split('\n').length > 4 ? 7 : 4}
          placeholder="Écris ta réponse ici (elle reste enregistrée sur cet appareil)…" aria-label={`Ta réponse à la question ${k + 1}`} spellCheck="false" />
        {!open ? <button className="ghost" onClick={() => setShown(x => ({ ...x, [k]: true }))}>Voir le corrigé</button>
          : <div className="corrige">
            <div className="en">Corrigé</div>
            <pre>{p.sql || p.text}</pre>
            <div className="en">Coche ce que ta réponse contient</div>
            {p.check.map((c, j) => <label key={j} className="crit">
              <input type="checkbox" checked={!!mine.checks?.[j]} onChange={() => toggle(k, j, p.check.length)} />
              <span>{c}</span>
            </label>)}
          </div>}
      </section>;
    })}
  </article>;
}
