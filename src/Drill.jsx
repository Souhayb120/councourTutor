import { useEffect, useRef, useState } from 'react';
import { DRILLS, makeDrill } from './drills.js';

const KINDS = { mix: 'Mélange', ...DRILLS };

// Typed-answer calculation practice: a fresh exercise every time, corrected with the full method.
export function Drill({ back, celebrate, onRight, initial = 'mix' }) {
  const start = KINDS[initial] ? initial : 'mix';
  const [kind, setKind] = useState(start);
  const [ex, setEx] = useState(() => makeDrill(start));
  const [text, setText] = useState('');
  const [res, setRes] = useState(null); // null | 'ok' | 'ko'
  const [score, setScore] = useState({ ok: 0, n: 0, streak: 0 });
  const input = useRef(null), nextBtn = useRef(null);

  useEffect(() => { (res ? nextBtn : input).current?.focus(); }, [res, ex]);

  function next(k = kind) { setEx(makeDrill(k)); setText(''); setRes(null); }
  function submit(e) {
    e.preventDefault();
    if (res) return next();
    if (!text.trim()) return;
    const ok = ex.check(text), streak = ok ? score.streak + 1 : 0;
    setRes(ok ? 'ok' : 'ko');
    if (ok) onRight(ex.kind);
    setScore(s => ({ ok: s.ok + ok, n: s.n + 1, streak }));
    if (ok && streak && streak % 5 === 0) celebrate(`${streak} calculs justes d'affilée !`);
  }

  return <section className="band"><div className="res drill">
    <button className="back" onClick={back}>← Retour</button>
    <h1>Exercices de calcul</h1>
    <p className="note">Des valeurs nouvelles à chaque fois, comme le jour du concours. Tape ta réponse, la correction détaille la méthode.</p>
    <div className="seg" role="tablist">{Object.entries(KINDS).map(([k, l]) =>
      <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); next(k); }}>{l}</button>)}
    </div>
    <form className="card drillcard" key={ex.q} onSubmit={submit}>
      <div className="qhead"><span className="qcat">{DRILLS[ex.kind]}</span>
        <span className="pts">{score.ok}/{score.n} justes{score.streak >= 3 && ` · série ${score.streak}`}</span></div>
      <div className="qtext">{ex.q}</div>
      <input ref={input} className={`tinput${res ? ` ${res}` : ''}`} value={text} onChange={e => setText(e.target.value)}
        readOnly={!!res} placeholder={ex.placeholder} aria-label="Ta réponse" autoComplete="off" spellCheck="false" />
      {res && <div className={`fb ${res}`} aria-live="polite">
        <b>{res === 'ok' ? 'Juste !' : `Pas tout à fait. Réponse : ${ex.answer}`}</b>
        <div className="en">Méthode</div><p>{ex.explain}</p>
      </div>}
      <div className="actions">
        {!res && <button type="button" className="ghost" onClick={() => next()}>Passer</button>}
        <button ref={nextBtn} className="go" disabled={!res && !text.trim()}>{res ? 'Exercice suivant →' : 'Vérifier'}</button>
      </div>
    </form>
  </div></section>;
}
