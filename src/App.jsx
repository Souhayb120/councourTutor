import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LETTERS, LEVELS, shuffle, prep, isRight, pickExam, byLevel, loadStats, saveStats, loadRun, saveRun, clearRun, schedule, dueNow, nextDue, dailySession, practiceOrder } from './quiz.js';
import { LESSONS, lessonFor } from './lessons.js';
import { Courses, LessonPage, LessonDrawer } from './Learn.jsx';
import { Drill } from './Drill.jsx';
import { EcritList, EcritPage } from './Ecrit.jsx';
import { Roadmap } from './Roadmap.jsx';
import { About } from './About.jsx';
import { roadmapState } from './roadmap.js';
import { loadEcrit } from './ecrit.js';

const PRAISE = ['Juste !', 'Bien vu !', 'Parfait !', 'Exact !', 'Bravo !', 'Excellent !', 'Tu gères !'];
const OOPS = ['Pas tout à fait…', 'Presque !', 'Question piège, celle-là.', 'Raté, mais tu vas la retenir.', 'Pas grave, on apprend en se trompant.'];
const pickOne = a => a[Math.random() * a.length | 0];
// streak milestones get a little party
const cheer = s => (s === 3 ? 'Série de 3, tu chauffes !' : s === 5 ? 'Série de 5, impressionnant !' : s >= 10 && s % 5 === 0 ? `${s} d'affilée, inarrêtable !` : '');

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, k) => ({
    '--x': `${Math.random() * 100}%`, '--d': `${Math.random() * .35}s`, '--h': (k * 47) % 360,
    '--r': `${Math.random() * 720 - 360}deg`, '--s': `${6 + Math.random() * 6}px`,
  })), []);
  return <div className="confetti" aria-hidden="true">{bits.map((st, k) => <i key={k} style={st} />)}</div>;
}
const EXAM_MS = 90 * 60e3;

// Plain #name routes so courses can be bookmarked and the back button works: #cours, #cours-<lesson id>.
const parseHash = h => (h === 'cours' ? { name: 'courses' } : h.startsWith('cours-') ? { name: 'lesson', id: h.slice(6) }
  : h === 'parcours' ? { name: 'roadmap' } : h === 'apropos' ? { name: 'about' } : h.startsWith('exercices') ? { name: 'drill', kind: h.slice(10) || 'mix' } : h === 'ecrit' ? { name: 'ecrit' } : h.startsWith('ecrit-') ? { name: 'ecritPage', id: h.slice(6) }
  : { name: 'home' });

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
  // fade out the index.html splash once the questions are in (shown at least ~1 s so it doesn't just flash)
  useEffect(() => {
    const el = document.getElementById('splash');
    if (!el || (!cats && !error)) return;
    const t = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, Math.max(0, 1000 - performance.now()));
    return () => clearTimeout(t);
  }, [cats, error]);
  useEffect(() => { saveStats(stats); }, [stats]);
  useEffect(() => { scrollTo(0, 0); }, [view]);
  useEffect(() => {
    const onHash = () => { setDrawer(null); setView(parseHash(location.hash.slice(1))); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  // one celebration overlay (confetti + message) shared by every screen
  const [party, setParty] = useState(null);
  const celebrate = useCallback(msg => setParty({ msg, key: Date.now() }), []);
  useEffect(() => { if (party) { const t = setTimeout(() => setParty(null), 2400); return () => clearTimeout(t); } }, [party]);
  const markRead = id => {
    if (stats.read[id]) return;
    const read = { ...stats.read, [id]: 1 };
    setStats(s => ({ ...s, read: { ...s.read, [id]: 1 } }));
    const l = LESSONS.find(x => x.id === id), n = LESSONS.filter(x => read[x.id]).length;
    celebrate(n === LESSONS.length ? 'Tous les cours lus, chapeau !'
      : LESSONS.filter(x => x.cat === l.cat).every(x => read[x.id]) ? `Tous les cours « ${cats.find(c => c.id === l.cat)?.name} » lus !`
      : `Cours terminé ! ${n}/${LESSONS.length}`);
  };
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const all = useMemo(() => (cats || []).flatMap(c => c.questions), [cats]);
  // study plan, re-read on every screen change (written-test marks live outside stats)
  const road = useMemo(() => cats && roadmapState({ stats, cats, ecrit: loadEcrit() }), [cats, stats, view]);
  const phasesDone = road ? road.phases.filter(p => p.done).length : null, prevDone = useRef(null);
  useEffect(() => {
    if (phasesDone === null) return;
    if (prevDone.current !== null && phasesDone > prevDone.current)
      celebrate(road.finished ? 'Parcours terminé : tu es prêt pour le concours !' : `Phase terminée : ${road.phases[phasesDone - 1].title} !`);
    prevDone.current = phasesDone;
  }, [phasesDone]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="band">Impossible de charger api/all.json. Lance <code>npm run dev</code>.</p>;
  if (!cats) return null; // the splash in index.html covers the wait

  const go = h => { if (location.hash.slice(1) !== h) location.hash = h; setView(parseHash(h)); };
  // every run goes from easy to hard
  const start = (qs, mode, title) => qs.length && setView({ name: 'quiz', qs: byLevel(qs).map(prep), mode, title, key: Date.now() });
  // unsure = right but "J'hésite": not counted as mastered (0.5) and reviewed again tomorrow like a miss
  const record = (q, ok, streak, unsure) => setStats(s => ({ ...s, r: { ...s.r, [q.id]: ok ? (unsure ? 0.5 : 1) : 0 },
    best: Math.max(s.best, streak), due: schedule(s.due, q.id, ok && !unsure) }));
  const review = q => setDrawer(lessonFor(q));
  const resume = r => setView({ name: 'quiz', qs: r.qs, mode: r.mode, title: r.title, saved: r, key: Date.now() });
  const run = view.name === 'home' && loadRun();
  const tab = view.name === 'courses' || view.name === 'lesson' ? 'cours' : view.name === 'roadmap' ? 'parcours' : 'qcm';
  // open whatever a roadmap step points to
  const act = st => st.kind === 'lesson' ? go('cours-' + st.id)
    : st.kind === 'practice' ? (c => start(practiceOrder(c, stats), 'learn', c.name))(cats.find(c => c.id === st.cat))
    : st.kind === 'drill' ? go('exercices-' + st.drill) : st.kind === 'ecrit' ? go('ecrit-' + st.id)
    : start(pickExam(cats), 'exam', 'Examen blanc');
  const drillRight = k => setStats(s => ({ ...s, drill: { ...s.drill, [k]: (s.drill[k] || 0) + 1 } }));
  const setExamDate = d => setStats(s => ({ ...s, examDate: d }));

  return <>
    {view.name !== 'quiz' && <nav className="nav"><div className="wrap">
      <button className="brand" onClick={() => go('')} aria-label="PrépaConcours, accueil"><i /><span className="bname">PrépaConcours</span></button>
      <div className="tabs">
        <button className={tab === 'parcours' ? 'on' : ''} onClick={() => go('parcours')}>Parcours <small>{Math.round(road.progress * 100)}%</small></button>
        <button className={tab === 'qcm' ? 'on' : ''} onClick={() => go('')}>S'entraîner</button>
        <button className={tab === 'cours' ? 'on' : ''} onClick={() => go('cours')}>Cours <small>{LESSONS.length}</small></button>
      </div>
    </div></nav>}
    <main>
      {view.name === 'home' && <Home cats={cats} all={all} stats={stats} start={start} run={run} resume={resume} celebrate={celebrate} openCourses={() => go('cours')} openDrill={() => go('exercices')} openEcrit={() => go('ecrit')} road={road} act={act} openRoad={() => go('parcours')} />}
      {view.name === 'about' && <About back={() => go('')} stats={{ questions: all.length, subjects: cats.length, lessons: LESSONS.length }} />}
      {view.name === 'roadmap' && <Roadmap state={road} examDate={stats.examDate} setExamDate={setExamDate} act={act} />}
      {view.name === 'ecrit' && <EcritList open={id => go('ecrit-' + id)} back={() => go('')} />}
      {view.name === 'ecritPage' && <EcritPage key={view.id} id={view.id} back={() => go('ecrit')} celebrate={celebrate} />}
      {view.name === 'drill' && <Drill key={view.kind} initial={view.kind} back={() => go('')} celebrate={celebrate} onRight={drillRight} />}
      {view.name === 'courses' && <Courses cats={cats} read={stats.read} open={id => go('cours-' + id)} />}
      {view.name === 'lesson' && <LessonPage id={view.id} cats={cats} all={all} markRead={markRead}
        open={id => go('cours-' + id)} back={() => go('cours')} practise={(l, qs) => start(shuffle(qs), 'learn', l.title)} />}
      {view.name === 'quiz' && <Quiz key={view.key} qs={view.qs} mode={view.mode} title={view.title} saved={view.saved} record={record} celebrate={celebrate} onQuit={() => go('')}
        review={review} drawerOpen={!!drawer}
        onFinish={answers => {
          clearRun();
          if (view.mode === 'exam') setStats(s => ({ ...s, exams: [...s.exams, { at: Date.now(), note: answers.filter(a => a.ok).length / view.qs.length * 20 }] }));
          setView({ name: 'result', title: view.title, qs: view.qs, mode: view.mode, answers });
        }} />}
      {view.name === 'result' && <Result {...view} onHome={() => go('')} start={start} review={review} />}
    </main>
    {party && <div key={party.key}><Confetti /><div className="toast" role="status">{party.msg}</div></div>}
    {drawer && <LessonDrawer lesson={drawer} onClose={closeDrawer} />}
    {view.name !== 'quiz' && <footer className="band"><div className="wrap">
      <p className="credit"><b>PrépaConcours</b> · créé par Souhayb Hadi, développeur web full stack ·{' '}
        <button className="linkbtn" onClick={() => go('apropos')}>À propos</button></p>
      API JSON ouverte (fichiers statiques) : <code>api/categories.json</code> · <code>api/questions/{'{id}'}.json</code> · <code>api/all.json</code>.
      Format d'une question : <code>{'{"q","o":[options],"a":[index bonnes réponses],"e":"explication","s":"source","code"?}'}</code>.
      La progression est enregistrée dans ce navigateur uniquement.
    </div></footer>}
  </>;
}

function Home({ cats, all, stats, start, run, resume, celebrate, openCourses, openDrill, openEcrit, road, act, openRoad }) {
  const [term, setTerm] = useState('');
  const [msg, setMsg] = useState('');
  const seen = all.filter(q => q.id in stats.r);
  const ok = seen.filter(q => stats.r[q.id] === 1).length;
  const wrong = all.filter(q => stats.r[q.id] === 0);
  const session = useMemo(() => dailySession(cats, stats), [cats, stats]);
  const dueIds = new Set(dueNow(stats.due)), today = all.filter(q => dueIds.has(q.id));
  const later = Object.keys(stats.due).length - dueIds.size;
  const when = t => { const d = Math.round((t - new Date().setHours(0, 0, 0, 0)) / 864e5); return d <= 1 ? 'demain' : `dans ${d} jours`; };

  // celebrate, once each, a subject whose 10 bubbles just filled up and a new best streak
  useEffect(() => {
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem('qcm-cheer')) || {}; } catch { /* first visit */ }
    const full = cats.filter(c => Math.round(c.questions.filter(q => stats.r[q.id] === 1).length / c.count * 10) === 10).map(c => c.id);
    const fresh = full.find(id => !seen.cats?.includes(id));
    const msg = fresh ? `Matière maîtrisée : ${cats.find(c => c.id === fresh).name} !`
      : stats.best >= 5 && stats.best > (seen.best ?? 0) ? `Nouveau record : série de ${stats.best} !` : '';
    try { localStorage.setItem('qcm-cheer', JSON.stringify({ cats: full, best: stats.best })); } catch { /* storage unavailable */ }
    if (msg) celebrate(msg);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const practice = c => start(practiceOrder(c, stats), 'learn', c.name);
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
      <div className="roadcta">
        <div><small>Ton parcours · phase {road.current + 1}/7 · {Math.round(road.progress * 100)} %</small>
          <b>{road.next ? `Prochaine étape : ${road.next.title}` : 'Parcours terminé, bravo !'}</b>
          <span className="readbar"><i style={{ width: `${road.progress * 100}%` }} /></span></div>
        <div className="roadbtns">
          {road.next && <button className="go" onClick={() => act(road.next)}>{road.progress ? 'Continuer' : 'Commencer'}</button>}
          <button className="ghost" onClick={openRoad}>Voir le parcours</button>
        </div>
      </div>
    </div></div>
    <div className="band"><div className="wrap home">
      <div>
        <h2>Choisis une matière</h2>
        <p className="note">Chaque matière commence par les questions faciles et finit par les difficiles. Les bulles se remplissent avec les questions réussies.</p>
        <div className="sheet">{cats.map((c, i) => {
          const m = c.questions.filter(q => stats.r[q.id] === 1).length, f = Math.round(m / c.count * 10);
          const n = d => c.questions.filter(q => q.d === d).length;
          return <button className="row" key={c.id} onClick={() => practice(c)} style={{ '--h': i * 360 / cats.length | 0, '--i': i }}>
            <span className="n">{String(i + 1).padStart(2, '0')}</span>
            <span className="name">{c.name}<small>{c.desc}</small>
              <span className="lvls"><span className="lvl l1">{n(1)} faciles</span><span className="lvl l2">{n(2)} moyennes</span><span className="lvl l3">{n(3)} difficiles</span></span></span>
            <span className="bubbles">{Array.from({ length: 10 }, (_, k) => <i key={k} className={k < f ? 'on' : ''} />)}</span>
            <span className="pc">{m}/{c.count}</span>
          </button>;
        })}</div>
      </div>
      <aside className="modes">
        {run && <button className="mode resume" onClick={() => resume(run)}>
          <b>Reprendre : {run.title}</b><span>Question {(run.i ?? run.answers?.length ?? 0) + 1} / {run.qs.length}, là où tu t'es arrêté</span></button>}
        <button className="mode main" onClick={() => start(session.qs, 'learn', 'Session du jour')}>
          <b>Session du jour</b><span>{session.qs.length} questions, environ 15 min : {[session.review && `${session.review} à revoir`,
            session.weakest && `ta matière la plus faible (${session.weakest.name})`, 'des nouvelles'].filter(Boolean).join(', ')}.</span></button>
        <button className="mode" onClick={() => start(pickExam(cats), 'exam', 'Examen blanc')}>
          <b>Examen blanc</b><span>60 questions de toutes les matières, du facile au difficile, 90 minutes</span></button>
        <button className="mode" onClick={() => start(shuffle(all).slice(0, 20), 'learn', 'Révision express')}>
          <b>Révision express</b><span>20 questions au hasard, du facile au difficile, correction immédiate</span></button>
        <button className={`mode srs${today.length ? ' due' : ''}`} disabled={!today.length} onClick={() => start(shuffle(today), 'learn', 'Révision du jour')}>
          <b>À revoir aujourd'hui ({today.length})</b>
          <span>{today.length ? "Tes erreurs reviennent après 1, 3, 7, 14 puis 30 jours : c'est comme ça qu'on retient."
            : later ? `Rien pour aujourd'hui. Prochaine révision ${when(nextDue(stats.due))}.` : 'Les questions ratées reviendront ici au bon moment.'}</span></button>
        <button className="mode" disabled={!wrong.length} onClick={() => start(shuffle(wrong), 'learn', 'Mes erreurs')}>
          <b>Mes erreurs ({wrong.length})</b><span>Rejoue seulement les questions ratées</span></button>
        <button className="mode" onClick={openDrill}>
          <b>Exercices de calcul</b><span>Sous-réseaux et conversions binaire / hexa, avec des valeurs nouvelles à chaque fois</span></button>
        <button className="mode" onClick={openEcrit}>
          <b>Épreuve écrite</b><span>Requêtes SQL, MCD → MLD, algorithmes, plan d'adressage : rédige puis compare au corrigé</span></button>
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

function Quiz({ qs, mode, title, saved, record, celebrate, onFinish, onQuit, review, drawerOpen }) {
  const exam = mode === 'exam';
  // picks[k] = the options ticked for question k: a draft in exam mode, the validated answer in learn mode
  const [picks, setPicks] = useState(() => saved?.picks ?? saved?.answers?.map(a => a.sel) ?? []);
  const [i, setI] = useState(() => saved?.i ?? Math.min(saved?.answers?.length ?? 0, qs.length - 1));
  const [flags, setFlags] = useState(saved?.flags ?? []);
  const [sel, setSel] = useState([]);
  const [streak, setStreak] = useState(saved?.streak ?? 0);
  const [praise, setPraise] = useState('');
  const [left, setLeft] = useState(saved?.left ?? EXAM_MS);
  const [confirm, setConfirm] = useState(false);
  const [pts, setPts] = useState(saved?.pts ?? 0);
  const [gain, setGain] = useState(null);
  const [jokers, setJokers] = useState(saved?.jokers ?? 3);
  const [cut, setCut] = useState([]);
  const [unsure, setUnsure] = useState(false);
  const end = useRef(Date.now() + (saved?.left ?? EXAM_MS));
  const fbRef = useRef(null), dlg = useRef(null), omrRef = useRef(null);
  // keep the current question visible in the answer-sheet strip (a horizontal scroller on phones)
  useEffect(() => {
    const g = omrRef.current, c = g?.children[i];
    if (g && c && g.scrollWidth > g.clientWidth) g.scrollLeft = c.offsetLeft - g.clientWidth / 2 + c.clientWidth / 2;
  }, [i]);
  const q = qs[i];
  const done = !exam && !!picks[i];
  const cur = exam || done ? picks[i] || [] : sel;
  const last = i + 1 === qs.length;
  const answered = qs.filter((_, k) => picks[k]?.length).length;
  const flagged = flags.filter(Boolean).length;

  const results = () => qs.flatMap((x, k) => (picks[k]?.length ? [{ q: x, sel: picks[k], ok: isRight(x, picks[k]) }] : []));
  function finish() {
    const r = results();
    if (exam) r.forEach(a => record(a.q, a.ok, 0));
    onFinish(r);
  }

  // latest values for the timer and keyboard handlers
  const live = useRef();
  live.current = { finish, pick, go, move, done, sel, setUnsure, busy: drawerOpen || confirm };

  useEffect(() => {
    if (!exam) return;
    const id = setInterval(() => {
      const l = Math.max(0, end.current - Date.now());
      setLeft(l);
      if (!l) { clearInterval(id); live.current.finish(); }
    }, 1000);
    return () => clearInterval(id);
  }, [exam]);

  useEffect(() => {
    const onKey = e => {
      if (live.current.busy || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), n = /^[1-8]$/.test(k) ? +k - 1 : LETTERS.indexOf(k);
      if (k.length === 1 && n >= 0) live.current.pick(n);
      else if (e.key === 'Enter') { e.preventDefault(); live.current.go(); }
      else if (!exam && e.key === '?' && !live.current.done) live.current.setUnsure(u => !u);
      else if (exam && e.key === 'ArrowRight') live.current.move(1);
      else if (exam && e.key === 'ArrowLeft') live.current.move(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [exam]);

  useEffect(() => { saveRun({ qs, mode, title, picks, flags, i, streak, pts, jokers, left: end.current - Date.now() }); }, [picks, flags, i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (done) fbRef.current?.scrollIntoView({ block: 'nearest' }); }, [done]);
  // exam: no right/wrong until the end, so cheer progress instead (each milestone once)
  const peak = useRef(answered);
  useEffect(() => {
    if (!exam || answered <= peak.current) return;
    peak.current = answered;
    const msg = answered === qs.length ? 'Tout est répondu ! Relis tes marques puis rends ta copie.'
      : answered === Math.ceil(qs.length / 2) ? 'À mi-chemin, courage !' : answered % 10 === 0 ? `${answered} réponses, continue !` : '';
    if (msg) celebrate(msg);
  }, [answered]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { confirm ? dlg.current?.showModal() : dlg.current?.close(); }, [confirm]);

  const setPick = v => setPicks(p => { const n = [...p]; n[i] = v; return n; });
  function validate(chosen) {
    const ok = isRight(q, chosen), s = ok ? streak + 1 : 0;
    record(q, ok, s, unsure);
    setPick(chosen); setStreak(s);
    setPraise(pickOne(ok ? PRAISE : OOPS));
    if (!ok) return;
    const n = unsure ? 5 : 10 + Math.min(s - 1, 5) * 2; // streak bonus, capped; half points for a hesitant answer
    setPts(p => p + n); setGain({ n, key: Date.now() });
    if (cheer(s)) celebrate(cheer(s));
  }
  // 50/50 joker: hide wrong options until one wrong and the right one remain
  const wrongs = q.o.map((_, k) => k).filter(k => !q.a.includes(k));
  const canJoker = !exam && !done && !q.multi && jokers > 0 && !cut.length && wrongs.length >= 2;
  function joker() {
    if (!canJoker) return;
    setCut(shuffle(wrongs).slice(0, Math.min(2, wrongs.length - 1))); setJokers(j => j - 1); setSel([]);
  }
  function move(d) { const k = i + d; if (k >= 0 && k < qs.length) { setI(k); setSel([]); setCut([]); setUnsure(false); } }
  function pick(k) {
    if (done || k >= q.o.length || cut.includes(k)) return;
    const flip = s => (s.includes(k) ? s.filter(x => x !== k) : [...s, k]);
    if (exam) return setPick(flip(cur));
    if (!q.multi) { setSel([k]); return validate([k]); }
    setSel(flip);
  }
  function go() {
    if (exam) return last ? setConfirm(true) : move(1);
    if (!done) return sel.length && validate(sel);
    last ? finish() : move(1);
  }

  const mm = left / 60e3 | 0, ss = String((left / 1e3 | 0) % 60).padStart(2, '0');
  const ok = done && isRight(q, picks[i]);
  const cls = k => !done ? (cut.includes(k) ? 'opt gone' : cur.includes(k) ? 'opt sel' : 'opt')
    : q.a.includes(k) ? 'opt good' : cur.includes(k) ? 'opt bad' : 'opt dim';
  const cell = k => [k === i && 'cur', exam ? picks[k]?.length && 'fill' : picks[k] && (isRight(qs[k], picks[k]) ? 'good' : 'bad'), flags[k] && 'flag'].filter(Boolean).join(' ');

  return <section className="quiz">
    <header className="qtop"><div className="qbar">
      <button className="back" onClick={onQuit} title="Ta progression est sauvegardée">← Quitter</button>
      <span className="meta"><b>{title}</b><span>Question {i + 1} sur {qs.length} · {answered} répondue{answered > 1 ? 's' : ''}</span></span>
      {!exam && <span className="pts" aria-label={`${pts} points`}>{pts} pts{gain && <i key={gain.key} className="gain">+{gain.n}</i>}</span>}
      {!exam && <span key={streak} className={`pill${streak >= 3 ? ' hot' : ''}`}>Série {streak}</span>}
      {exam && <span className={`pill clock${left < 5 * 60e3 ? ' warn' : ''}`} role="timer" aria-label="Temps restant">{mm}:{ss}</span>}
    </div>
    <div className="track"><i style={{ width: `${answered / qs.length * 100}%` }} /></div></header>

    <div className="qlayout">
      <div className="card" key={i}>
        <div className="qhead"><span className="qnum">Q{i + 1}</span><span className={`lvl l${q.d}`}>{LEVELS[q.d]}</span><span className="qcat">{q.cat}{q.s && ` · ${q.s}`}</span>
          {exam && <button className={`flagbtn${flags[i] ? ' on' : ''}`} aria-pressed={!!flags[i]}
            onClick={() => setFlags(f => { const n = [...f]; n[i] = !n[i]; return n; })}>⚑ {flags[i] ? 'Marquée' : 'À revoir'}</button>}
          {!exam && !done && <button className={`flagbtn unsure${unsure ? ' on' : ''}`} aria-pressed={unsure} onClick={() => setUnsure(u => !u)}
            title="Touche ? · une bonne réponse donnée en hésitant reviendra demain">{unsure ? 'J\'hésite ✓' : 'J\'hésite'}</button>}</div>
        <div className="qtext">{q.q}</div>
        {q.code && <pre>{q.code}</pre>}
        <div className="hint">{exam ? 'Coche la ou les bonnes réponses. Tu peux revenir sur chaque question avant de rendre ta copie.'
          : q.multi ? 'Plusieurs bonnes réponses : coche-les toutes puis valide' : 'Une seule bonne réponse'}</div>
        <div className="opts" role="group" aria-label="Réponses">{q.o.map((o, k) =>
          <button key={`${i}-${k}`} className={cls(k)} disabled={done} aria-pressed={cur.includes(k)} onClick={() => pick(k)}>
            <span className="bub">{LETTERS[k]}</span><span>{o}</span>
          </button>)}
        </div>
        {done && <div ref={fbRef} className={`fb ${ok ? 'ok' : 'ko'}`} aria-live="polite">
          <b>{ok && unsure ? `Juste ! Tu hésitais : on la revoit demain pour bien l'ancrer. +${gain?.n ?? 5} pts`
            : ok ? `${praise}${streak >= 3 ? ` ${streak} d'affilée` : ''} +${gain?.n ?? 10} pts` : `${praise} La bonne réponse : ${q.a.map(k => LETTERS[k]).join(', ')}`}</b>
          <div className="en">Why (English)</div><p>{q.e}</p>
          {lessonFor(q) && <button className="revoir" onClick={() => review(q)}>Revoir le cours : {lessonFor(q).title}</button>}
        </div>}
        <div className="actions">
          {exam && <button className="ghost" disabled={!i} onClick={() => move(-1)}>← Précédente</button>}
          {!exam && !done && <button className="ghost joker" disabled={!canJoker} onClick={joker}
            title="Retire deux mauvaises réponses (questions à une seule réponse)">50/50 · {jokers} joker{jokers > 1 ? 's' : ''}</button>}
          <button className="go" disabled={!exam && !done && !sel.length} onClick={go}>
            {exam ? (last ? 'Rendre la copie' : 'Suivante →') : !done ? 'Valider' : last ? 'Voir le résultat' : 'Question suivante →'}
          </button>
        </div>
      </div>

      <aside className="omr" aria-label="Feuille de réponses">
        <div className="omr-head"><b>Feuille de réponses</b><span>{answered}/{qs.length}</span></div>
        <div className="omr-grid" ref={omrRef}>{qs.map((_, k) => exam
          ? <button key={k} className={cell(k)} aria-current={k === i} aria-label={`Question ${k + 1}`} onClick={() => { setI(k); setSel([]); }}>{k + 1}</button>
          : <span key={k} className={cell(k)}>{k + 1}</span>)}</div>
        <div className="legend">{exam
          ? <><span><i className="fill" />répondue</span><span><i className="flag" />à revoir</span></>
          : <><span><i className="good" />juste</span><span><i className="bad" />faux</span></>}</div>
        {exam && <button className="go wide" onClick={() => setConfirm(true)}>Rendre la copie</button>}
      </aside>
    </div>
    <p className="keys">Clavier : A–H ou 1–8 pour cocher · Entrée pour {exam ? 'passer à la suivante · ← → pour naviguer' : 'valider · ? pour « J\'hésite »'}</p>

    {exam && <dialog ref={dlg} className="modal" onClose={() => setConfirm(false)}>
      <h2>Rendre la copie ?</h2>
      <p>{answered} question{answered > 1 ? 's' : ''} répondue{answered > 1 ? 's' : ''} sur {qs.length}.
        {answered < qs.length && <> <b className="warntxt">{qs.length - answered} sans réponse</b> (comptées fausses).</>}
        {flagged > 0 && <> {flagged} marquée{flagged > 1 ? 's' : ''} à revoir.</>}</p>
      <p className="note">Temps restant : {mm}:{ss}. Une fois rendue, la copie est corrigée et tu ne peux plus la modifier.</p>
      <div className="actions">
        <button className="ghost" onClick={() => setConfirm(false)}>Continuer l'épreuve</button>
        <button className="go" onClick={finish}>Rendre la copie</button>
      </div>
    </dialog>}
  </section>;
}

// score ticks up from 0 on the result page
function CountUp({ to }) {
  const [v, setV] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0);
  useEffect(() => {
    const t0 = performance.now(); let id;
    const tick = t => { const k = Math.min(1, (t - t0) / 900); setV(to * (1 - (1 - k) ** 3)); if (k < 1) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return v.toFixed(1).replace('.0', '');
}

function Result({ title, qs, mode, answers, onHome, start, review }) {
  const [all, setAll] = useState(false);
  const byId = new Map(answers.map(a => [a.q.id, a]));
  const good = answers.filter(a => a.ok).length;
  const missed = qs.filter(q => !byId.get(q.id)?.ok);
  const note = good / qs.length * 20, pass = note >= 10;
  // some concours take points off wrong answers: show what this paper would score with -0.25
  const malus = Math.max(0, (good - 0.25 * (answers.length - good)) / qs.length * 20);
  const fmt = (q, ks) => ks.map(k => `${LETTERS[k]}) ${q.o[k]}`).join(' · ');
  const cats = Object.values(qs.reduce((m, q) => {
    const c = m[q.cat] ??= { name: q.cat, n: 0, ok: 0 };
    c.n++; if (byId.get(q.id)?.ok) c.ok++;
    return m;
  }, {})).sort((a, b) => a.ok / a.n - b.ok / b.n);
  const list = all ? qs : missed;

  return <section className="band"><div className="res">
    {pass && <Confetti />}
    <button className="back" onClick={onHome}>← Retour à la feuille</button>
    <div className="reshead">
      <div>
        <h1>{title}</h1>
        <p>{good} bonne{good > 1 ? 's' : ''} réponse{good > 1 ? 's' : ''} sur {qs.length}{answers.length < qs.length && ` · ${qs.length - answers.length} sans réponse`}.</p>
        <p className="verdict">{note >= 16 ? 'Excellent ! Tu es prêt pour le concours.' : note >= 10 ? 'Bien joué ! Encore un effort sur les matières en rouge.'
          : note >= 5 ? 'Bon début. Lis les corrections : chaque erreur comprise est un point gagné.' : 'Courage ! On recommence doucement, les cours sont là pour t\'aider.'}</p>
        {mode === 'exam' && answers.length > good && <p className="note">Avec un barème à points négatifs (−0,25 par réponse fausse, utilisé par certains concours) :
          <b> {malus.toFixed(1).replace('.0', '')}/20</b>. Une question sans réponse ne coûte rien : en cas de vrai doute, mieux vaut parfois la laisser.</p>}
      </div>
      <div className="score">
        <span className="big"><CountUp to={note} /><small>/20</small></span>
        <span className={`stamp ${pass ? 'ok' : 'ko'}`}>{pass ? 'ADMIS' : 'À REVOIR'}</span>
      </div>
    </div>

    {cats.length > 1 && <div className="breakdown">
      <h2>Par matière</h2>
      {cats.map(c => { const p = Math.round(c.ok / c.n * 100); return <div key={c.name} className="brow">
        <span>{c.name}</span>
        <span className="bar"><i className={p >= 50 ? 'ok' : 'ko'} style={{ width: `${p}%` }} /></span>
        <b>{c.ok}/{c.n}</b>
      </div>; })}
    </div>}

    <div className="actions" style={{ justifyContent: 'flex-start' }}>
      {missed.length > 0 && <button className="go" onClick={() => start(shuffle(missed), 'learn', 'Rejouer les erreurs')}>Rejouer les {missed.length} erreurs</button>}
      <button className="ghost" onClick={onHome}>Nouvelle épreuve</button>
    </div>

    <div className="seg" role="tablist">
      <button role="tab" aria-selected={!all} className={all ? '' : 'on'} onClick={() => setAll(false)}>Erreurs ({missed.length})</button>
      <button role="tab" aria-selected={all} className={all ? 'on' : ''} onClick={() => setAll(true)}>Toutes ({qs.length})</button>
    </div>
    {!list.length && <p>Aucune erreur, sans faute !</p>}
    <div className="review">{list.map(q => { const a = byId.get(q.id), sel = a?.sel || []; return <article key={q.id} className={a?.ok ? 'ok' : 'ko'}>
      <div className="qcat">Q{qs.indexOf(q) + 1} · {q.cat}{q.s && ` · ${q.s}`}</div>
      <h3>{q.q}</h3>
      {q.code && <pre>{q.code}</pre>}
      {!a?.ok && <p className="you">Ta réponse : {sel.length ? fmt(q, sel) : 'aucune'}</p>}
      <p className="right">Bonne réponse : {fmt(q, q.a)}</p>
      <p>{q.e}</p>
      {lessonFor(q) && <button className="revoir" onClick={() => review(q)}>Revoir le cours : {lessonFor(q).title}</button>}
    </article>; })}</div>
  </div></section>;
}
