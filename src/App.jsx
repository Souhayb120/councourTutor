import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LETTERS, LEVELS, shuffle, prep, isRight, pickExam, byLevel, loadStats, saveStats, loadRun, saveRun, clearRun } from './quiz.js';
import { LESSONS, lessonFor } from './lessons.js';
import { Courses, LessonPage, LessonDrawer } from './Learn.jsx';

const PRAISE = ['Juste !', 'Bien vu !', 'Parfait !', 'Exact !', 'Bravo !'];
const EXAM_MS = 90 * 60e3;

// Plain #name routes so courses can be bookmarked and the back button works: #cours, #cours-<lesson id>.
const parseHash = h => (h === 'cours' ? { name: 'courses' } : h.startsWith('cours-') ? { name: 'lesson', id: h.slice(6) } : { name: 'home' });

export default function App() {
  const [cats, setCats] = useState(null);
  const [error, setError] = useState(false);
  const [stats, setStats] = useState(loadStats);
  const [view, setView] = useState(() => parseHash(location.hash.slice(1)));
  const [drawer, setDrawer] = useState(null);

  useEffect(() => {
    fetch('api/all.json').then(r => r.json()).then(d => {
      for (const c of d) for (const q of c.questions) { q.cat = c.name; q.catId = c.id; }
      setCats(d);
    }).catch(() => setError(true));
  }, []);
  useEffect(() => { saveStats(stats); }, [stats]);
  useEffect(() => { scrollTo(0, 0); }, [view]);
  useEffect(() => {
    const onHash = () => { setDrawer(null); setView(parseHash(location.hash.slice(1))); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const markRead = useCallback(id => setStats(s => (s.read[id] ? s : { ...s, read: { ...s.read, [id]: 1 } })), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const all = useMemo(() => (cats || []).flatMap(c => c.questions), [cats]);

  if (error) return <p className="band">Impossible de charger api/all.json. Lance <code>npm run dev</code>.</p>;
  if (!cats) return <p className="band">Chargement…</p>;

  const go = h => { if (location.hash.slice(1) !== h) location.hash = h; setView(parseHash(h)); };
  // every run goes from easy to hard
  const start = (qs, mode, title) => qs.length && setView({ name: 'quiz', qs: byLevel(qs).map(prep), mode, title, key: Date.now() });
  const record = (q, ok, streak) => setStats(s => ({ ...s, r: { ...s.r, [q.id]: ok ? 1 : 0 }, best: Math.max(s.best, streak) }));
  const review = q => setDrawer(lessonFor(q));
  // an unfinished run (learn mode, last answer given) goes straight to its result
  const resume = r => r.answers.length >= r.qs.length
    ? (clearRun(), setView({ name: 'result', title: r.title, qs: r.qs, answers: r.answers }))
    : setView({ name: 'quiz', ...r, saved: r, key: Date.now() });
  const run = view.name === 'home' && loadRun();
  const tab = view.name === 'courses' || view.name === 'lesson' ? 'cours' : 'qcm';

  return <>
    {view.name !== 'quiz' && <nav className="nav"><div className="wrap">
      <button className="brand" onClick={() => go('')}><i />QCM Concours</button>
      <div className="tabs">
        <button className={tab === 'qcm' ? 'on' : ''} onClick={() => go('')}>S'entraîner</button>
        <button className={tab === 'cours' ? 'on' : ''} onClick={() => go('cours')}>Cours <small>{LESSONS.length}</small></button>
      </div>
    </div></nav>}
    <main>
      {view.name === 'home' && <Home cats={cats} all={all} stats={stats} start={start} run={run} resume={resume} openCourses={() => go('cours')} />}
      {view.name === 'courses' && <Courses cats={cats} read={stats.read} open={id => go('cours-' + id)} />}
      {view.name === 'lesson' && <LessonPage id={view.id} cats={cats} all={all} markRead={markRead}
        open={id => go('cours-' + id)} back={() => go('cours')} practise={(l, qs) => start(shuffle(qs), 'learn', l.title)} />}
      {view.name === 'quiz' && <Quiz key={view.key} qs={view.qs} mode={view.mode} title={view.title} saved={view.saved} record={record} onQuit={() => go('')}
        review={review} drawerOpen={!!drawer}
        onFinish={answers => clearRun() || setView({ name: 'result', title: view.title, qs: view.qs, answers })} />}
      {view.name === 'result' && <Result {...view} onHome={() => go('')} start={start} review={review} />}
    </main>
    {drawer && <LessonDrawer lesson={drawer} onClose={closeDrawer} />}
    <footer className="band"><div className="wrap">
      API JSON ouverte (fichiers statiques) : <code>api/categories.json</code> · <code>api/questions/{'{id}'}.json</code> · <code>api/all.json</code>.
      Format d'une question : <code>{'{"q","o":[options],"a":[index bonnes réponses],"e":"explication","s":"source","code"?}'}</code>.
      La progression est enregistrée dans ce navigateur uniquement.
    </div></footer>
  </>;
}

function Home({ cats, all, stats, start, run, resume, openCourses }) {
  const [term, setTerm] = useState('');
  const [msg, setMsg] = useState('');
  const seen = all.filter(q => q.id in stats.r);
  const ok = seen.filter(q => stats.r[q.id] === 1).length;
  const wrong = all.filter(q => stats.r[q.id] === 0);

  const practice = c => {
    // unseen and missed questions first, so practice always moves forward
    const done = q => stats.r[q.id] === 1;
    start(shuffle(c.questions.filter(q => !done(q))).concat(shuffle(c.questions.filter(done))), 'learn', c.name);
  };
  const search = e => {
    e.preventDefault();
    const t = term.trim().toLowerCase();
    if (!t) return;
    const qs = all.filter(q => [q.q, ...q.o, q.code || '', q.e].join(' ').toLowerCase().includes(t));
    setMsg(qs.length ? '' : `Aucune question ne parle de « ${t} ».`);
    start(shuffle(qs), 'learn', `Sujet : ${t}`);
  };
  const tiles = [[all.length, 'questions'], [seen.length, 'déjà répondues'],
    [seen.length ? Math.round(ok / seen.length * 100) + '%' : '—', 'de réussite'], [stats.best, 'meilleure série']];

  return <section>
    <div className="top band"><div className="wrap">
      <h1>Feuille de révision · Concours technicien développement informatique</h1>
      <p>QCM tirés des concours Finances, Santé, Équipement et autres ministères, plus les classiques qui reviennent chaque année, et une matière Culture générale & Maroc pour l'épreuve théorique. Questions en français, corrections expliquées en anglais.</p>
      <div className="stats">{tiles.map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
    </div></div>
    <div className="band"><div className="wrap home">
      <div>
        <h2>Choisis une matière</h2>
        <p className="note">Chaque matière commence par les questions faciles et finit par les difficiles. Les bulles se remplissent avec les questions réussies.</p>
        <div className="sheet">{cats.map((c, i) => {
          const m = c.questions.filter(q => stats.r[q.id] === 1).length, f = Math.round(m / c.count * 10);
          const n = d => c.questions.filter(q => q.d === d).length;
          return <button className="row" key={c.id} onClick={() => practice(c)}>
            <span className="n">{String(i + 1).padStart(2, '0')}</span>
            <span className="name">{c.name}<small>{c.desc}</small>
              <span className="lvls"><span className="lvl l1">{n(1)} faciles</span><span className="lvl l2">{n(2)} moyennes</span><span className="lvl l3">{n(3)} difficiles</span></span></span>
            <span className="bubbles">{Array.from({ length: 10 }, (_, k) => <i key={k} className={k < f ? 'on' : ''} />)}</span>
            <span className="pc">{m}/{c.count}</span>
          </button>;
        })}</div>
      </div>
      <aside className="modes">
        {run && <button className="mode main" onClick={() => resume(run)}>
          <b>Reprendre : {run.title}</b><span>Question {Math.min(run.answers.length + 1, run.qs.length)} / {run.qs.length}, là où tu t'es arrêté</span></button>}
        <button className="mode main" onClick={() => start(pickExam(cats), 'exam', 'Examen blanc')}>
          <b>Examen blanc</b><span>60 questions de toutes les matières, du facile au difficile, 90 minutes</span></button>
        <button className="mode" onClick={() => start(shuffle(all).slice(0, 20), 'learn', 'Révision express')}>
          <b>Révision express</b><span>20 questions au hasard, du facile au difficile, correction immédiate</span></button>
        <button className="mode" disabled={!wrong.length} onClick={() => start(shuffle(wrong), 'learn', 'Mes erreurs')}>
          <b>Mes erreurs ({wrong.length})</b><span>Rejoue seulement les questions ratées</span></button>
        <button className="mode" onClick={openCourses}>
          <b>Cours express</b><span>{LESSONS.length} fiches courtes : binaire, sous-réseaux, SQL, Merise…</span></button>
        <form className="search" onSubmit={search}>
          <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Sujet : port, HAVING, RAID…" aria-label="Chercher un sujet" />
          <button>Go</button>
        </form>
        {msg && <p className="note">{msg}</p>}
      </aside>
    </div></div>
  </section>;
}

function Quiz({ qs, mode, title, saved, record, onFinish, onQuit, review, drawerOpen }) {
  const exam = mode === 'exam';
  const [i, setI] = useState(saved?.answers.length ?? 0);
  const [sel, setSel] = useState([]);
  const [done, setDone] = useState(false);
  const [answers, setAnswers] = useState(saved?.answers ?? []);
  const [streak, setStreak] = useState(saved?.streak ?? 0);
  const [praise, setPraise] = useState('');
  const [left, setLeft] = useState(saved?.left ?? EXAM_MS);
  // exam clock pauses while the page is closed: resume from the time left
  const end = useRef(Date.now() + (saved?.left ?? EXAM_MS));
  const fbRef = useRef(null);
  const q = qs[i];
  const toggle = q.multi || exam;
  const last = i + 1 === qs.length;

  // latest values for the timer and keyboard handlers
  const live = useRef();
  live.current = { answers, pick, go, done, sel, drawerOpen };

  useEffect(() => {
    if (!exam) return;
    const id = setInterval(() => {
      const l = Math.max(0, end.current - Date.now());
      setLeft(l);
      if (!l) { clearInterval(id); onFinish(live.current.answers); }
    }, 1000);
    return () => clearInterval(id);
  }, [exam, onFinish]);

  useEffect(() => {
    const onKey = e => {
      if (live.current.drawerOpen || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), n = /^[1-8]$/.test(k) ? +k - 1 : LETTERS.indexOf(k);
      if (k.length === 1 && n >= 0) live.current.pick(n);
      else if (e.key === 'Enter' && (live.current.done || live.current.sel.length)) { e.preventDefault(); live.current.go(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { saveRun({ qs, mode, title, answers, streak, left: end.current - Date.now() }); }, [answers]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (done) fbRef.current?.scrollIntoView({ block: 'nearest' }); }, [done]);

  function validate(chosen) {
    const ok = isRight(q, chosen);
    const s = ok ? streak + 1 : 0;
    const next = [...answers, { q, sel: chosen, ok }];
    record(q, ok, s);
    setAnswers(next); setStreak(s);
    setPraise(PRAISE[Math.random() * PRAISE.length | 0]);
    if (exam) advance(next); else setDone(true);
  }
  function advance(list = answers) {
    if (last) return onFinish(list);
    setI(i + 1); setSel([]); setDone(false);
  }
  function pick(k) {
    if (done || k >= q.o.length) return;
    if (!toggle) { setSel([k]); return validate([k]); }
    setSel(s => (s.includes(k) ? s.filter(x => x !== k) : [...s, k]));
  }
  function go() { done ? advance() : sel.length && validate(sel); }

  const mm = left / 60e3 | 0, ss = String((left / 1e3 | 0) % 60).padStart(2, '0');
  const ok = done && answers.at(-1).ok;
  const cls = k => !done ? (sel.includes(k) ? 'opt sel' : 'opt')
    : q.a.includes(k) ? 'opt good' : sel.includes(k) ? 'opt bad' : 'opt dim';

  return <section className="band">
    <div className="qbar">
      <button className="back" onClick={onQuit}>← Feuille</button>
      <span className="meta">{title} · {i + 1} / {qs.length}</span>
      {!exam && <span className="pill">Série {streak}</span>}
      {exam && <span className="pill">{mm}:{ss}</span>}
    </div>
    <div className="track"><i style={{ width: `${i / qs.length * 100}%` }} /></div>
    <div className="card">
      <div className="qhead"><span className="qnum">Q{i + 1}</span><span className={`lvl l${q.d}`}>{LEVELS[q.d]}</span><span className="qcat">{q.cat}{q.s && ` · ${q.s}`}</span></div>
      <div className="qtext">{q.q}</div>
      {q.code && <pre>{q.code}</pre>}
      <div className="hint">{exam ? 'Cochez la ou les bonnes réponses'
        : q.multi ? 'Plusieurs bonnes réponses : coche-les toutes puis valide' : 'Une seule bonne réponse'}</div>
      <div className="opts">{q.o.map((o, k) =>
        <button key={`${i}-${k}`} className={cls(k)} disabled={done} onClick={() => pick(k)}>
          <span className="bub">{LETTERS[k]}</span><span>{o}</span>
        </button>)}
      </div>
      {done && <div ref={fbRef} className={`fb ${ok ? 'ok' : 'ko'}`}>
        <b>{ok ? praise + (streak >= 3 ? ` ${streak} d'affilée` : '') : `Faux. Bonne réponse : ${q.a.map(k => LETTERS[k]).join(', ')}`}</b>
        <div className="en">Why (English)</div><p>{q.e}</p>
        {lessonFor(q) && <button className="revoir" onClick={() => review(q)}>Revoir le cours : {lessonFor(q).title}</button>}
      </div>}
      <div className="actions">
        <button className="go" disabled={!done && !sel.length} onClick={go}>
          {!done ? (exam ? 'Valider et continuer' : 'Valider') : last ? 'Voir le résultat' : 'Question suivante'}
        </button>
      </div>
    </div>
    <p className="keys">Clavier : A–F ou 1–6 pour cocher, Entrée pour valider</p>
  </section>;
}

function Result({ title, qs, answers, onHome, start, review }) {
  const good = answers.filter(a => a.ok).length;
  const answered = new Set(answers.map(a => a.q.id));
  const missed = answers.filter(a => !a.ok).concat(qs.filter(q => !answered.has(q.id)).map(q => ({ q, sel: [] })));
  const note = good / qs.length * 20, pass = note >= 10;
  const fmt = (q, ks) => ks.map(k => `${LETTERS[k]}) ${q.o[k]}`).join(' · ');

  return <section className="band"><div className="res">
    <button className="back" onClick={onHome}>← Retour à la feuille</button>
    <h1>{title}</h1>
    <div className="score">
      <span className="big">{note.toFixed(1).replace('.0', '')}/20</span>
      <span className={`stamp ${pass ? 'ok' : 'ko'}`}>{pass ? 'ADMIS' : 'À REVOIR'}</span>
    </div>
    <p>{good} bonnes réponses sur {qs.length}. {missed.length ? 'Lis les corrections ci-dessous : c\'est là que tu progresses.' : 'Aucune erreur, sans faute !'}</p>
    {missed.length > 0 && <div className="actions" style={{ justifyContent: 'flex-start' }}>
      <button className="go" onClick={() => start(shuffle(missed.map(m => m.q)), 'learn', 'Rejouer les erreurs')}>Rejouer les erreurs</button>
    </div>}
    <div className="review">{missed.map(({ q, sel }) => <article key={q.id}>
      <div className="qcat">{q.cat}{q.s && ` · ${q.s}`}</div>
      <h3>{q.q}</h3>
      {q.code && <pre>{q.code}</pre>}
      <p className="you">Ta réponse : {sel.length ? fmt(q, sel) : 'aucune'}</p>
      <p className="right">Bonne réponse : {fmt(q, q.a)}</p>
      <p>{q.e}</p>
      {lessonFor(q) && <button className="revoir" onClick={() => review(q)}>Revoir le cours : {lessonFor(q).title}</button>}
    </article>)}</div>
  </div></section>;
}
