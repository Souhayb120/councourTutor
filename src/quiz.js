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
  const picked = cats.flatMap(c => shuffle(c.questions).slice(0, Math.max(2, Math.round(n * c.count / total))));
  // rounding can leave the exam a few questions short: top it up from the rest
  const ids = new Set(picked.map(q => q.id));
  const extra = shuffle(cats.flatMap(c => c.questions).filter(q => !ids.has(q.id))).slice(0, Math.max(0, n - picked.length));
  return byLevel(shuffle([...picked, ...extra]).slice(0, n));
};

const KEY = 'qcm-st';
export const loadStats = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {}, r = s.r || {};
    // first load with spaced repetition: every question already missed is due now
    const due = s.due || Object.fromEntries(Object.keys(r).filter(id => r[id] === 0).map(id => [id, { lvl: 0, at: 0 }]));
    return { r, best: s.best || 0, read: s.read || {}, due, exams: s.exams || [], drill: s.drill || {}, examDate: s.examDate || '' };
  } catch { return { r: {}, best: 0, read: {}, due: {}, exams: [], drill: {}, examDate: '' }; }
};

// Spaced repetition: a missed question comes back tomorrow, then after 3, 7, 14 and 30 days of right answers.
export const GAPS = [1, 3, 7, 14, 30];
const DAY = 864e5;
const today = now => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const schedule = (due, id, ok, now = Date.now()) => {
  const cur = due[id];
  if (!ok) return { ...due, [id]: { lvl: 0, at: today(now) + GAPS[0] * DAY } };
  if (!cur) return due; // never missed: nothing to review
  const lvl = cur.lvl + 1;
  const { [id]: _, ...rest } = due;
  return lvl >= GAPS.length ? rest : { ...rest, [id]: { lvl, at: today(now) + GAPS[lvl] * DAY } };
};
export const dueNow = (due, now = Date.now()) => Object.keys(due).filter(id => due[id].at <= now);
// the next day something becomes due, for "rien aujourd'hui, prochain : …"
export const nextDue = due => Math.min(...Object.values(due).map(d => d.at));
export const saveStats = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } };

// The quiz in progress, so a run can be resumed after closing the page.
const RUN = 'qcm-run';
export const loadRun = () => { try { return JSON.parse(localStorage.getItem(RUN)); } catch { return null; } };
export const saveRun = r => { try { localStorage.setItem(RUN, JSON.stringify(r)); } catch { /* storage unavailable */ } };
export const clearRun = () => { try { localStorage.removeItem(RUN); } catch { /* storage unavailable */ } };

// Daily session: what is due for review, then the weakest subject, then new questions (topped up to n).
export function dailySession(cats, stats, now = Date.now(), n = 20) {
  const all = cats.flatMap(c => c.questions), taken = new Set();
  const take = qs => { qs.forEach(q => taken.add(q.id)); return qs; };
  const due = new Set(dueNow(stats.due, now));
  const review = take(shuffle(all.filter(q => due.has(q.id))).slice(0, n / 2));
  // success rate per subject, only once at least 3 of its questions were answered
  const rate = c => { const seen = c.questions.filter(q => q.id in stats.r); return seen.length >= 3 ? seen.filter(q => stats.r[q.id] === 1).length / seen.length : 1; };
  const weakest = [...cats].sort((a, b) => rate(a) - rate(b))[0];
  const weak = rate(weakest) < 1 ? take(shuffle(weakest.questions.filter(q => stats.r[q.id] !== 1 && !taken.has(q.id))).slice(0, 5)) : [];
  const fresh = take(shuffle(all.filter(q => !(q.id in stats.r) && !taken.has(q.id))).slice(0, n - taken.size));
  const more = shuffle(all.filter(q => !taken.has(q.id))).slice(0, n - taken.size);
  return { qs: [...review, ...weak, ...fresh, ...more], review: review.length, weakest: weak.length ? weakest : null };
}

// Practising a subject: unseen and missed questions first, so practice always moves forward.
export const practiceOrder = (c, stats) => {
  const done = q => stats.r[q.id] === 1;
  return shuffle(c.questions.filter(q => !done(q))).concat(shuffle(c.questions.filter(done)));
};
