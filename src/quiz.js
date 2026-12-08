// Pure quiz logic, shared by the components (and testable on its own).
export const LETTERS = 'ABCDEFGH';

export const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Shuffle options so the answer's position teaches nothing; keep order when an option refers to the others.
const FIXED = /proposition|aucun|toutes|les trois|autre/i;
export const prep = q => {
  if (q.o.some(o => FIXED.test(o))) return q;
  const order = shuffle(q.o.map((_, k) => k));
  return { ...q, o: order.map(k => q.o[k]), a: order.flatMap((k, i) => (q.a.includes(k) ? [i] : [])) };
};

export const isRight = (q, sel) => {
  const s = [...sel].sort((x, y) => x - y);
  return s.length === q.a.length && s.every((v, i) => v === q.a[i]);
};

export const LEVELS = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile' };

// Easy → medium → hard. Stable, so the order inside a level is kept (shuffle or priority chosen by the caller).
export const byLevel = qs => [...qs].sort((a, b) => (a.d || 2) - (b.d || 2));

// Mock exam: every category represented in proportion to its size, ordered from easy to hard.
export const pickExam = (cats, n = 60) => {
  const total = cats.reduce((t, c) => t + c.count, 0);
  return byLevel(shuffle(cats.flatMap(c => shuffle(c.questions).slice(0, Math.max(2, Math.round(n * c.count / total))))).slice(0, n));
};

const KEY = 'qcm-st';
export const loadStats = () => {
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; return { r: s.r || {}, best: s.best || 0, read: s.read || {} }; }
  catch { return { r: {}, best: 0, read: {} }; }
};
export const saveStats = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } };

// The quiz in progress, so a run can be resumed after closing the page.
const RUN = 'qcm-run';
export const loadRun = () => { try { return JSON.parse(localStorage.getItem(RUN)); } catch { return null; } };
export const saveRun = r => { try { localStorage.setItem(RUN, JSON.stringify(r)); } catch { /* storage unavailable */ } };
export const clearRun = () => { try { localStorage.removeItem(RUN); } catch { /* storage unavailable */ } };
