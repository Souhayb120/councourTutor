import { KIND_LABEL } from './roadmap.js';

const DAY = 864e5;

// Pace: how many days per remaining phase until the concours date (if the user gave one).
function pace(examDate, phasesLeft) {
  if (!examDate) return 'Rythme conseillé : une phase par semaine, environ 1 h par jour, soit 7 semaines pour tout le parcours.';
  const days = Math.ceil((new Date(examDate + 'T00:00') - new Date().setHours(0, 0, 0, 0)) / DAY);
  if (days < 0) return 'La date du concours est passée : mets à jour la date pour recalculer ton rythme.';
  if (!phasesLeft) return `Parcours terminé, concours dans ${days} jour${days > 1 ? 's' : ''} : garde le rythme avec la Session du jour et un examen blanc par semaine.`;
  const per = days / phasesLeft;
  return `Concours dans ${days} jour${days > 1 ? 's' : ''} pour ${phasesLeft} phase${phasesLeft > 1 ? 's' : ''} : environ ${Math.max(1, Math.floor(per))} jour${per >= 2 ? 's' : ''} par phase.`
    + (per < 3 ? ' C\'est serré : vise les étapes « S\'entraîner » et la Session du jour en priorité.' : '');
}

export function Roadmap({ state, examDate, setExamDate, act }) {
  const { phases, next, progress, current, finished } = state;
  const left = phases.filter(p => !p.done).length;
  return <section className="band"><div className="res road">
    <h1>Ton parcours</h1>
    <p className="lead-s">De zéro au jour du concours : 7 phases du plus facile au plus difficile. Dans chaque phase tu <b>apprends</b> (cours),
      tu <b>t'entraînes</b> (QCM, calculs, écrit), puis tu valides l'objectif. Les étapes se cochent toutes seules avec tes résultats.</p>

    <div className="roadtop">
      <div>
        <div className="roadpct"><b>{Math.round(progress * 100)} %</b><span>du parcours</span></div>
        <div className="readbar"><i style={{ width: `${progress * 100}%` }} /></div>
      </div>
      <label className="examdate"><span>Date du concours</span>
        <input type="date" value={examDate} onChange={e => setExamDate(e.target.value)} /></label>
    </div>
    <p className="note">{pace(examDate, left)}</p>

    {next ? <div className="nextstep">
      <div><small>Prochaine étape · Phase {next.phase + 1} · {KIND_LABEL[next.kind]}</small><b>{next.title}</b><span>{next.detail}</span></div>
      <button className="go" onClick={() => act(next)}>Commencer</button>
    </div> : <div className="nextstep done"><div><small>Parcours terminé</small><b>Tu es prêt pour le concours !</b>
      <span>Continue avec la Session du jour et un examen blanc par semaine pour rester au niveau.</span></div></div>}

    <ol className="phases">{phases.map((ph, p) => {
      const state = ph.done ? 'done' : p === current ? 'now' : 'later';
      return <li key={p} className={`phase ${state}`}>
        <div className="phead">
          <span className="pnum">{ph.done ? '✓' : p + 1}</span>
          <div><h2>{ph.title}</h2><p>{ph.goal}</p></div>
          <span className="ppct">{ph.done ? 'Terminé' : `${Math.round(ph.progress * 100)} %`}</span>
        </div>
        <details open={state === 'now'}>
          <summary>{ph.steps.filter(s => s.done).length}/{ph.steps.length} étapes · voir le détail</summary>
          <ul className="steps-r">{ph.steps.map((s, k) => <li key={k} className={s.done ? 'ok' : ''}>
            <span className={`kind k-${s.kind}`}>{KIND_LABEL[s.kind]}</span>
            <span className="st"><b>{s.title}</b><small>{s.detail}</small>
              {!s.done && s.progress > 0 && <span className="mini"><i style={{ width: `${s.progress * 100}%` }} /></span>}</span>
            <button className={s.done ? 'ghost' : 'go'} onClick={() => act(s)}>{s.done ? 'Revoir' : 'Ouvrir'}</button>
          </li>)}</ul>
        </details>
      </li>;
    })}</ol>
    {finished && <p className="verdict">Bravo, tout le parcours est validé.</p>}
  </div></section>;
}
