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
