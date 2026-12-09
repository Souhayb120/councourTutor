// The study plan: phases from easy to hard, each step ticked automatically from the saved progress.
// Pure data + logic (tested in quiz.test.js); the page is Roadmap.jsx.
import { LESSONS } from './lessons.js';
import { ECRIT, ecritRatio } from './ecrit.js';
import { DRILLS } from './drills.js';

const L = id => ({ kind: 'lesson', id });
const P = (cat, n = 20, rate = 0.7) => ({ kind: 'practice', cat, n, rate });

export const ROADMAP = [
  { title: 'Les bases', goal: 'Compter en binaire et en hexa, connaître les unités, le matériel et Excel.',
    steps: [L('binaire'), L('unites'), { kind: 'drill', drill: 'base', n: 10 }, P('general'), L('memoires-raid'), P('materiel', 15), L('bureautique')] },
  { title: 'Réseaux', goal: 'Adresses IP, sous-réseaux, modèle OSI, équipements et ports : le chapitre le plus fréquent.',
    steps: [L('classes-ip'), L('sous-reseaux'), { kind: 'drill', drill: 'subnet', n: 10 }, L('osi'), L('equipements'), P('reseaux', 30), L('ports'), P('ports'), { kind: 'ecrit', id: 'reseau-plan' }] },
  { title: 'Bases de données', goal: 'Du MCD au MLD, la normalisation et les requêtes SQL, en QCM et à l\'écrit.',
    steps: [L('merise-cardinalites'), L('normalisation'), P('merise', 15), { kind: 'ecrit', id: 'merise-mld' }, { kind: 'ecrit', id: 'normalisation' },
      L('sql-groupby'), L('sql-jointures'), P('sql', 25), { kind: 'ecrit', id: 'sql-notes' }, L('sql-familles'), P('sgbd', 15)] },
  { title: 'Programmation', goal: 'Algorithmes, Java et POO, les autres langages, le web et UML.',
    steps: [L('algo-trace'), P('algo'), { kind: 'ecrit', id: 'algo-notes' }, L('java-pieges'), P('java'), { kind: 'ecrit', id: 'java-compte' },
      L('langages-bases'), P('langages', 15), L('web-bases'), P('web'), L('uml-relations'), P('uml', 15)] },
  { title: 'Systèmes, sécurité, génie logiciel', goal: 'Linux, serveurs, sécurité, outils du développeur et gestion de projet.',
    steps: [L('linux-droits'), L('infra'), P('systemes', 15), L('securite-bases'), P('securite', 15), L('outils-dev'), L('genie-projet'), P('genie', 15)] },
  { title: 'Culture générale & droit', goal: 'Institutions, actualité, chantiers du Maroc, droit du numérique et fonction publique.',
    steps: [L('institutions'), L('actualite'), L('sante-protection'), L('maroc-chantiers'), P('culture', 30), L('droit-numerique'), P('droit', 15)] },
  { title: 'Sprint final', goal: 'Cas pratiques, épreuve écrite complète, puis examens blancs jusqu\'à être régulier.',
    steps: [L('methode-problemes'), P('problemes'), { kind: 'ecrit', id: 'sql-commandes' }, { kind: 'ecrit', id: 'algo-palindrome' }, { kind: 'exam', n: 2, note: 12 }] },
];

export const KIND_LABEL = { lesson: 'Apprendre', practice: "S'entraîner", drill: 'Calculer', ecrit: 'Rédiger', exam: 'Valider' };

// ctx = { stats, cats, ecrit (saved written-test answers) } → { title, done, progress 0..1, detail }
export function stepStatus(step, { stats, cats, ecrit = {} }) {
  if (step.kind === 'lesson') {
    const l = LESSONS.find(x => x.id === step.id), done = !!stats.read[step.id];
    return { title: l.title, done, progress: +done, detail: done ? 'Lu' : `${l.min} min de lecture` };
  }
  if (step.kind === 'practice') {
    const c = cats.find(x => x.id === step.cat), need = Math.min(step.n, c.count);
    const answered = c.questions.filter(q => q.id in stats.r).length, right = c.questions.filter(q => stats.r[q.id] === 1).length;
    const goal = Math.ceil(need * step.rate);
    const done = answered >= need && right / answered >= step.rate;
    return { title: c.name, done, progress: done ? 1 : Math.min(right / goal, 0.99),
      detail: `${right} juste${right > 1 ? 's' : ''} sur ${answered} · objectif : ${need} questions à ${step.rate * 100} %` };
  }
  if (step.kind === 'drill') {
    const k = stats.drill?.[step.drill] || 0;
    return { title: `Exercices : ${DRILLS[step.drill]}`, done: k >= step.n, progress: Math.min(k / step.n, 1), detail: `${Math.min(k, step.n)}/${step.n} calculs justes` };
  }
  if (step.kind === 'ecrit') {
    const e = ECRIT.find(x => x.id === step.id), r = ecritRatio(e, ecrit);
    return { title: `Écrit : ${e.title}`, done: r >= 0.7, progress: Math.min(r / 0.7, 1), detail: `${Math.round(r * 100)} % des critères · objectif 70 %` };
  }
  const passed = (stats.exams || []).filter(x => x.note >= step.note).length; // exam
  return { title: `${step.n} examens blancs à ${step.note}/20 ou plus`, done: passed >= step.n, progress: Math.min(passed / step.n, 1),
    detail: `${passed}/${step.n} réussi${passed > 1 ? 's' : ''}` };
}

// Everything the page needs: status of every step, phase progress, the next step to do, overall progress.
export function roadmapState(ctx) {
  const phases = ROADMAP.map(ph => {
    const steps = ph.steps.map(s => ({ ...s, ...stepStatus(s, ctx) }));
    return { ...ph, steps, done: steps.every(s => s.done), progress: steps.reduce((t, s) => t + s.progress, 0) / steps.length };
  });
  const all = phases.flatMap((ph, p) => ph.steps.map(s => ({ ...s, phase: p })));
  return { phases, next: all.find(s => !s.done) || null, progress: all.filter(s => s.done).length / all.length,
    current: Math.max(0, phases.findIndex(ph => !ph.done)), finished: phases.every(ph => ph.done) };
}
