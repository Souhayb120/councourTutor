// Run: npm test   (plain node, no framework)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prep, isRight, pickExam } from './quiz.js';

const cats = JSON.parse(readFileSync(new URL('../public/api/all.json', import.meta.url), 'utf8'));
const all = cats.flatMap(c => c.questions);

// shuffling options must keep the same correct texts
for (let n = 0; n < 20; n++) for (const q of all) {
  const p = prep(q);
  assert.deepEqual(p.a.map(k => p.o[k]).sort(), q.a.map(k => q.o[k]).sort(), q.id);
  assert.ok(isRight(p, [...p.a].reverse()), q.id);
}

const q = { o: ['a', 'b', 'c'], a: [0, 2] };
assert.ok(isRight(q, [2, 0]));
assert.ok(!isRight(q, [0]));        // partial = wrong
assert.ok(!isRight(q, [0, 1, 2]));  // extra = wrong

const exam = pickExam(cats);
assert.equal(exam.length, 60);
assert.equal(new Set(exam.map(x => x.id)).size, 60);
assert.equal(new Set(exam.map(x => x.id.split('-')[0])).size, cats.length); // every category present
assert.ok(exam.every((x, i) => i === 0 || exam[i - 1].d <= x.d), 'exam goes from easy to hard');

// every question has a level, every category has all three levels, and byLevel keeps order inside a level
const { byLevel } = await import('./quiz.js');
assert.ok(all.every(x => [1, 2, 3].includes(x.d)));
for (const c of cats) assert.deepEqual([...new Set(c.questions.map(x => x.d))].sort(), [1, 2, 3], c.id);
assert.deepEqual(byLevel([{ id: 'a', d: 3 }, { id: 'b', d: 1 }, { id: 'c', d: 3 }, { id: 'd', d: 1 }]).map(x => x.id), ['b', 'd', 'a', 'c']);
console.log(`quiz.js OK (${all.length} questions checked)`);

// netcalc: the exam's own subnetting answers
const { subnet, parseBase } = await import('./netcalc.js');
let s = subnet('180.35.128.0 255.255.240.0');
assert.equal(s.bc, '180.35.143.255'); assert.equal(s.prefix, 20); assert.equal(s.block, 16);
s = subnet('192.168.10.77/26');
assert.deepEqual([s.net, s.bc, s.first, s.last, s.hosts, s.mask, s.block], ['192.168.10.64', '192.168.10.127', '192.168.10.65', '192.168.10.126', 62, '255.255.255.192', 64]);
assert.equal(subnet('10.0.0.1 255.255.255.224').hosts, 30);
assert.equal(subnet('172.16.5.10/16').cls, 'B');
assert.equal(subnet('1.2.3.4/0').mask, '0.0.0.0');
assert.equal(subnet('1.2.3.4/32').hosts, 1);
for (const bad of ['147.126.256.9/24', '1.2.3/24', '1.2.3.4/33', '1.2.3.4 255.0.255.0', 'abc']) assert.equal(subnet(bad), null, bad);
assert.equal(parseBase('1011', 2), 11);
assert.equal(parseBase('D58', 16), 3416);
assert.equal(parseBase('1111101', 2), 125);
assert.equal(parseBase('102', 2), null);
console.log('netcalc.js OK');

// every question can send the learner to a lesson, and every lesson has questions to practise
const { LESSONS, lessonFor, questionsFor } = await import('./lessons.js');
const withCat = cats.flatMap(c => c.questions.map(q => ({ ...q, catId: c.id })));
assert.deepEqual(withCat.filter(q => !lessonFor(q)).map(q => q.id), []);
// a lesson is only linked from its own category or one it lists in `also` (loose tags used to mislink, e.g. SMTP -> algorithms)
for (const q of withCat) { const l = lessonFor(q); assert.ok(l.cat === q.catId || l.also?.includes(q.catId), `${q.id} -> ${l.id}`); }
for (const l of LESSONS) assert.ok(questionsFor(l, withCat).length >= 5, l.id);
assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
console.log(`lessons.js OK (${LESSONS.length} lessons)`);

// spaced repetition
{
  const { schedule, dueNow, GAPS } = await import('./quiz.js');
  const t = new Date(2026, 0, 10, 15).getTime(), day = 864e5, mid = new Date(2026, 0, 10).getTime();
  let due = schedule({}, 'q', true, t);
  assert.deepEqual(due, {});                                   // right and never missed: no review
  due = schedule(due, 'q', false, t);
  assert.deepEqual(due.q, { lvl: 0, at: mid + day });           // missed: back tomorrow from midnight
  assert.deepEqual(dueNow(due, t), []);
  assert.deepEqual(dueNow(due, mid + day), ['q']);
  due = schedule(due, 'q', true, mid + day);
  assert.equal(due.q.at, mid + day + GAPS[1] * day);            // right: gap grows
  due = schedule(due, 'q', false, mid + day);
  assert.equal(due.q.lvl, 0);                                   // missed again: back to the start
  for (let k = 0; k < GAPS.length; k++) due = schedule(due, 'q', true, t);
  assert.deepEqual(due, {});                                    // learned for good: leaves the queue
  console.log('spaced repetition OK');
}

// daily session
{
  const { dailySession } = await import('./quiz.js');
  const mk = (id, k) => Array.from({ length: k }, (_, i) => ({ id: `${id}-${i}` }));
  const cats = [{ id: 'a', questions: mk('a', 30) }, { id: 'b', questions: mk('b', 30) }];
  const stats = { r: { 'a-0': 1, 'a-1': 1, 'a-2': 1, 'b-0': 0, 'b-1': 0, 'b-2': 1 }, due: { 'b-0': { lvl: 0, at: 0 }, 'b-1': { lvl: 0, at: 9e15 } } };
  const s = dailySession(cats, stats, 1000);
  const ids = s.qs.map(q => q.id);
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, 20);                       // no duplicates
  assert.equal(ids[0], 'b-0'); assert.equal(s.review, 1);    // due first; b-1 is not due yet
  assert.equal(s.weakest.id, 'b');                           // b: 1/3 right, a: 3/3
  assert.ok(!ids.includes('a-0'));                           // mastered questions are not "new"
  assert.equal(dailySession(cats, { r: {}, due: {} }).weakest, null);
  console.log('daily session OK');
}

// generated exercises: the expected answer always passes its own check, and a few known cases
{
  const { makeDrill } = await import('./drills.js');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 400; k++) { const d = makeDrill('mix', rnd); assert.ok(d.check(d.answer), `${d.q} -> ${d.answer}`); assert.ok(d.explain); }
  const fixed = v => { const a = [...v]; return () => a.shift(); };
  // n = 202, 10 -> 2 (first pair), shown as 8 bits
  const b = makeDrill('base', fixed([202 / 256 + 1e-9, 0]));
  assert.equal(b.answer, '11001010'); assert.ok(b.check(' 11001010 ')); assert.ok(!b.check('11001011'));
  console.log('drills.js OK');
}

// written-test model answers: every SQL answer runs on a small database and gives the expected rows,
// the Java answer compiles (skipped when no JDK), the subnet plan matches netcalc
{
  const { ECRIT } = await import('./ecrit.js');
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE FILIERE (codeFil TEXT PRIMARY KEY, libelle TEXT);
    CREATE TABLE ETUDIANT (numEtu INT PRIMARY KEY, nom TEXT, prenom TEXT, ville TEXT, codeFil TEXT REFERENCES FILIERE);
    CREATE TABLE MATIERE (codeMat TEXT PRIMARY KEY, libelle TEXT, coef INT);
    CREATE TABLE NOTE (numEtu INT REFERENCES ETUDIANT, codeMat TEXT REFERENCES MATIERE, note REAL, PRIMARY KEY (numEtu, codeMat));
    INSERT INTO FILIERE VALUES ('DI','Développement'),('RS','Réseaux'),('VID','Filière vide');
    INSERT INTO ETUDIANT VALUES (1,'Zahi','Ali','Rabat','DI'),(2,'Amrani','Sara','Rabat','DI'),(3,'Bennani','Omar','Fès','RS'),(4,'Idrissi','Nora','Rabat','RS');
    INSERT INTO MATIERE VALUES ('BD','Bases de données',3),('ALG','Algorithmique',1);
    INSERT INTO NOTE VALUES (1,'BD',14),(1,'ALG',10),(2,'BD',19.5),(2,'ALG',8),(3,'BD',20),(3,'ALG',11);
    CREATE TABLE CLIENT (idClient INT PRIMARY KEY, nom TEXT, ville TEXT);
    CREATE TABLE PRODUIT (idProduit INT PRIMARY KEY, designation TEXT, prix REAL);
    CREATE TABLE COMMANDE (idCmd INT PRIMARY KEY, dateCmd TEXT, idClient INT REFERENCES CLIENT);
    CREATE TABLE LIGNE (idCmd INT REFERENCES COMMANDE, idProduit INT REFERENCES PRODUIT, qte INT, PRIMARY KEY (idCmd, idProduit));
    INSERT INTO CLIENT VALUES (1,'Atlas','Rabat'),(2,'Sahara','Agadir');
    INSERT INTO PRODUIT VALUES (1,'Clavier',100),(2,'Écran',1500),(3,'Serveur',1500),(4,'Souris',50);
    INSERT INTO COMMANDE VALUES (1,'2026-01-05',1),(2,'2026-01-06',1),(3,'2026-02-01',1),(4,'2026-02-02',2);
    INSERT INTO LIGNE VALUES (1,1,2),(1,2,1),(2,4,3),(3,1,1),(4,2,2);`);
  const rows = sql => db.prepare(sql).all().map(r => Object.values(r).join('|'));
  const sqlAnswers = Object.fromEntries(ECRIT.flatMap(e => e.parts.filter(p => p.sql).map((p, k) => [`${e.id}.${k}`, p.sql])));
  const expected = {
    'sql-notes.0': ['Amrani|Sara', 'Idrissi|Nora', 'Zahi|Ali'],
    'sql-notes.1': ['Développement|2', 'Réseaux|2', 'Filière vide|0'],
    'sql-notes.2': ['Bases de données|17.833333333333332'],
    'sql-notes.3': ['Idrissi|Nora'],
    'sql-notes.4': ['1|Zahi|13', '2|Amrani|16.625', '3|Bennani|17.75'],
    'sql-commandes.0': ['1|1700', '2|150', '3|100', '4|3000'],
    'sql-commandes.1': ['Serveur'],
    'sql-commandes.2': ['Atlas|3'],
    'sql-commandes.3': ['Écran|1500', 'Serveur|1500'],
  };
  for (const [k, want] of Object.entries(expected)) assert.deepEqual(rows(sqlAnswers[k]).sort(), want.sort(), k);
  db.exec(sqlAnswers['sql-notes.5']); // UPDATE: +1 in BD without going over 20
  assert.deepEqual(rows("SELECT numEtu, note FROM NOTE WHERE codeMat = 'BD' ORDER BY numEtu"), ['1|15', '2|19.5', '3|20']);
  assert.equal(Object.keys(sqlAnswers).length, Object.keys(expected).length + 1, 'every SQL answer is checked');

  const { subnet } = await import('./netcalc.js');
  const plan = ECRIT.find(e => e.id === 'reseau-plan').parts[1].text;
  for (const n of [0, 64, 128, 192]) { const s = subnet(`192.168.10.${n}/26`); assert.ok(plan.includes(s.net) && plan.includes(s.bc), s.net); }

  const { execSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  let jdk = true; try { execSync('javac -version', { stdio: 'ignore' }); } catch { jdk = false; }
  if (jdk) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ecrit-'));
    const java = ECRIT.find(e => e.id === 'java-compte').parts;
    fs.writeFileSync(path.join(dir, 'Compte.java'), java[0].text);
    fs.writeFileSync(path.join(dir, 'CompteEpargne.java'), java[1].text);
    fs.writeFileSync(path.join(dir, 'T.java'), 'public class T { public static void main(String[] a) { CompteEpargne c = new CompteEpargne(1, 1000, 0.05); if (c.retirer(5000)) throw new RuntimeException("overdraft"); c.ajouterInterets(); if (c.getSolde() != 1050) throw new RuntimeException("" + c.getSolde()); } }');
    execSync(`javac Compte.java CompteEpargne.java T.java && java -cp . T`, { cwd: dir, stdio: 'pipe' });
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`ecrit.js OK (${Object.keys(sqlAnswers).length} SQL answers run${jdk ? ', Java compiled and run' : ', no JDK: Java skipped'})`);
}

// study roadmap: every step points to real content, and progress is read from the saved stats
{
  const { ROADMAP, roadmapState, stepStatus } = await import('./roadmap.js');
  const { ECRIT } = await import('./ecrit.js');
  const ids = new Set(cats.map(c => c.id));
  const steps = ROADMAP.flatMap(p => p.steps);
  for (const s of steps) {
    if (s.kind === 'lesson') assert.ok(LESSONS.some(l => l.id === s.id), s.id);
    if (s.kind === 'practice') assert.ok(ids.has(s.cat), s.cat);
    if (s.kind === 'ecrit') assert.ok(ECRIT.some(e => e.id === s.id), s.id);
  }
  // every lesson and every subject appears somewhere in the plan
  for (const l of LESSONS) assert.ok(steps.some(s => s.kind === 'lesson' && s.id === l.id), `lesson ${l.id} missing from roadmap`);
  for (const id of ids) assert.ok(steps.some(s => s.kind === 'practice' && s.cat === id), `subject ${id} missing from roadmap`);

  const ctxCats = cats.map(c => ({ ...c, questions: c.questions.map((q, i) => ({ ...q, id: `${c.id}-${i + 1}` })) }));
  const empty = { r: {}, read: {}, exams: [], drill: {} };
  let st = roadmapState({ stats: empty, cats: ctxCats });
  assert.equal(st.progress, 0); assert.equal(st.current, 0); assert.equal(st.next.id, 'binaire'); assert.ok(!st.finished);
  st = roadmapState({ stats: { ...empty, read: { binaire: 1 } }, cats: ctxCats });
  assert.equal(st.next.id, 'unites');                                          // next step moves on
  const gen = ctxCats.find(c => c.id === 'general');
  const r = Object.fromEntries(gen.questions.slice(0, 20).map((q, i) => [q.id, i < 14 ? 1 : 0])); // 14/20 = 70 %
  assert.ok(stepStatus({ kind: 'practice', cat: 'general', n: 20, rate: 0.7 }, { stats: { ...empty, r }, cats: ctxCats }).done);
  r[gen.questions[0].id] = 0;                                                   // 13/20: not yet
  assert.ok(!stepStatus({ kind: 'practice', cat: 'general', n: 20, rate: 0.7 }, { stats: { ...empty, r }, cats: ctxCats }).done);
  assert.ok(stepStatus({ kind: 'exam', n: 2, note: 12 }, { stats: { ...empty, exams: [{ note: 13 }, { note: 12 }] }, cats: ctxCats }).done);
  assert.ok(!stepStatus({ kind: 'exam', n: 2, note: 12 }, { stats: { ...empty, exams: [{ note: 13 }, { note: 9 }] }, cats: ctxCats }).done);
  console.log(`roadmap.js OK (${ROADMAP.length} phases, ${steps.length} steps)`);
}
