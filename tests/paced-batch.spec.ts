import { test, expect } from '@playwright/test';
import { classroomQuestions } from '../src/services/classroomPack';
import { createQuestionEngine, questionStatus, questionTaughtDate } from '../src/services/questionEngine';
import { bank as cornerBank, eligible } from '../src/games/four-corners/engine';
import { selectBank } from '../src/games/spelling-bee/bank';
import pacedJeopardy from '../src/data/paced-jeopardy.json' with { type: 'json' };
import pacedCorners from '../src/data/paced-four-corners.json' with { type: 'json' };
import approvals from '../content/paced/2026-10/approvals.json' with { type: 'json' };
import novApprovals from '../content/paced/2026-11/approvals.json' with { type: 'json' };
import decApprovals from '../content/paced/2026-12/approvals.json' with { type: 'json' };
import janApprovals from '../content/paced/2027-01/approvals.json' with { type: 'json' };
import febApprovals from '../content/paced/2027-02/approvals.json' with { type: 'json' };
import octReview from '../content/paced/2026-10/review.json' with { type: 'json' };
import novReview from '../content/paced/2026-11/review.json' with { type: 'json' };
import decReview from '../content/paced/2026-12/review.json' with { type: 'json' };
import janReview from '../content/paced/2027-01/review.json' with { type: 'json' };
import febReview from '../content/paced/2027-02/review.json' with { type: 'json' };
import pacingBank from '../src/data/spelling-bee-pacing.json' with { type: 'json' };

const decisions = approvals.decisions as Record<string, string>;
const held = approvals.held as Record<string, string>;
const OCT = 'classthread-paced-2026-10', NOV = 'classthread-paced-2026-11', DEC = 'classthread-paced-2026-12', JAN = 'classthread-paced-2027-01', FEB = 'classthread-paced-2027-02';
const october = <T extends { packId: string }>(qs: T[]) => qs.filter(q => q.packId === OCT);

test('October batch: only teacher-approved items ship, in every game', () => {
  const octJ = october(pacedJeopardy), octC = october(pacedCorners);
  const shipped = [...octJ, ...octC].map(q => q.batchItemId);
  for (const id of shipped) { expect(decisions[id]).toBe('approve'); expect(held[id]).toBeUndefined(); }
  expect(shipped).not.toContain('K-fc-9'); // removed on the review page
  expect(octJ.length).toBe(64); expect(octC.length).toBe(57);
  // The teacher's requested edit is applied.
  expect(octC.find(q => q.batchItemId === '5-fc-2')!.question).toContain('“connect”');
  // Every paced question loads into its game.
  const ids = new Set(classroomQuestions({}).map(q => q.id));
  for (const q of octJ) expect(ids.has(q.id)).toBe(true);
  for (const q of octC) expect(cornerBank.some(c => c.id === q.id)).toBe(true);
});

test('October batch follows the rolling month: hidden before its day, Current for a month, then Review', () => {
  const qs = classroomQuestions({}).filter(q => q.packId === 'classthread-paced-2026-10');
  for (const q of [...qs, ...cornerBank.filter(q => q.packId === 'classthread-paced-2026-10')]) {
    const taught = questionTaughtDate(q)!;
    const before = new Date(Date.parse(taught) - 864e5).toISOString().slice(0, 10);
    expect(questionStatus(q, before)).toBeNull();
    expect(questionStatus(q, taught)).toBe('current');
    const month = new Date(`${taught}T12:00:00Z`); month.setUTCMonth(month.getUTCMonth() + 1);
    expect(questionStatus(q, month.toISOString().slice(0, 10))).toBe('review');
  }
  // An exact teaching day is used when the plan names one; otherwise the Friday of the week.
  const compound = october(pacedJeopardy).find(q => q.batchItemId === '2-fc-8') ?? october(pacedCorners).find(q => q.batchItemId === '2-fc-8')!;
  expect(questionTaughtDate(compound as never)).toBe('2026-10-29');
  const weekOnly = october(pacedJeopardy).find(q => !('taughtOn' in q))!;
  expect(new Date(`${questionTaughtDate(weekOnly as never)}T12:00:00Z`).getUTCDay()).toBe(5);
});

test('October batch on real school days: this week shows, next week stays hidden', () => {
  const engine = createQuestionEngine(classroomQuestions({}));
  const oct23 = engine.getQuestions({ grade: '2', range: 'current', asOf: '2026-10-23', unused: false }).filter(q => q.packId === 'classthread-paced-2026-10');
  expect(oct23.length).toBeGreaterThan(0);
  expect(oct23.every(q => q.weekIntroduced === '2026-10-19')).toBe(true);
  const nov2 = engine.getQuestions({ grade: '2', range: 'current', asOf: '2026-11-02', unused: false }).filter(q => q.packId === 'classthread-paced-2026-10');
  expect(nov2.some(q => q.weekIntroduced === '2026-10-26')).toBe(true);
  // Four Corners: standalone paced questions are eligible without a Jeopardy parent, and never early.
  const fcOct20 = eligible('2', 'Mixed Academic', 'current', '2026-10-20').filter(q => q.packId === 'classthread-paced-2026-10');
  expect(fcOct20.every(q => questionTaughtDate(q)! <= '2026-10-20')).toBe(true);
  expect(eligible('2', 'Social Studies', 'current', '2026-10-30').some(q => q.question === 'What is a region?')).toBe(true);
  expect(eligible('2', 'Social Studies', 'current', '2026-10-23').some(q => q.question === 'What is a region?')).toBe(false);
});

test('Spelling Bee: October words unlock on their days and the Kindergarten letters taught before fall break are in review', () => {
  const k = (today: string, mode: 'current' | 'review' | 'mixed') => selectBank({ grade: 'K', mode, cutoff: today, priorGrade: false }).map(w => w.word);
  expect(k('2026-10-19', 'current')).toContain('rabbit');
  expect(k('2026-10-20', 'current')).not.toContain('dog'); // D starts Wednesday Oct 21
  expect(k('2026-10-21', 'current')).toContain('dog');
  expect(k('2026-10-23', 'mixed')).not.toContain('egg'); // E is the week of Oct 26
  expect(k('2026-10-26', 'current')).toContain('egg');
  // C was taught Sept 23, so it is Review from Oct 23.
  expect(k('2026-10-23', 'review')).toEqual(expect.arrayContaining(['cat', 'can', 'pan', 'pin']));
  expect(k('2026-10-23', 'mixed')).toContain('cap'); // released: children who call the photo a hat are accepted with H
});

test('November batch: approved items ship; removed, held and Kindergarten photo words do not', () => {
  const dec = novApprovals.decisions as Record<string, string>, hold = novApprovals.held as Record<string, string>;
  const nov = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === NOV);
  expect(nov.length).toBe(209);
  for (const q of nov) { expect(dec[q.batchItemId]).toBe('approve'); expect(hold[q.batchItemId]).toBeUndefined(); }
  for (const id of ['3-jp-17', 'K-jp-1', 'K-jp-11', 'K-jp-15', 'K-jp-0']) expect(nov.map(q => q.batchItemId)).not.toContain(id);
  // Four Corners answers are spread across the corners, not always the first.
  const corners = pacedCorners.filter(q => q.packId === NOV);
  expect(new Set(corners.map(q => q.correctIndex)).size).toBe(4);
  // No Kindergarten Spelling Bee words until their photos exist; Trace's dinosaur edit is applied.
  const novWords = pacingBank.filter(w => w.evidenceId.startsWith('paced-2026-11-'));
  expect(novWords.length).toBe(127);
  expect(novWords.some(w => w.grade === 'K')).toBe(false);
  // Grade 3 explorer items: held on Nov 2, released on Nov 9 once the plan showed the explorers unit.
  for (const id of ['3-jp-5', '3-fc-3', '3-fc-4']) { expect(hold[id]).toBeUndefined(); expect(nov.map(q => q.batchItemId)).toContain(id); }
  for (const id of ['3-sb-6', '3-sb-7', '3-sb-8']) expect(novWords.map(w => w.evidenceId)).toContain(`paced-2026-11-${id}`);
  // Nov 2 review: new items added, the removed Piedmont question left out.
  for (const id of ['1-jp-w1', '1-jp-w2', '5-jp-w1']) expect(nov.map(q => q.batchItemId)).toContain(id);
  expect(novWords.map(w => w.word)).toEqual(expect.arrayContaining(['conflict', 'setting']));
  // Removed on Nov 2 and never added; its id 2-jp-w1 was reused on Nov 9 for an approved Georgia rivers question.
  expect(nov.some(q => q.question.includes('Atlanta') && q.question.includes('five regions'))).toBe(false);
  expect(nov.find(q => q.batchItemId === '2-jp-w1')!.question).toContain('eastern border');
  expect(nov.find(q => q.batchItemId === '1-jp-3')!.taughtOn).toBe('2026-11-05');
  expect(novWords.find(w => w.word === 'firsthand')!.curriculum.earliestEligible).toBe('2026-11-02');
  expect(novWords.find(w => w.word === 'dinosaur')!.clue).toContain('long time ago');
  // Nothing unlocks on Tue Nov 3 (no school), and nothing is visible before Nov 2.
  for (const q of nov) { expect(questionTaughtDate(q)).not.toBe('2026-11-03'); expect(questionStatus(q, '2026-10-30')).toBeNull(); }
  const engine = createQuestionEngine(classroomQuestions({}));
  const nov6 = engine.getQuestions({ grade: '3', range: 'current', asOf: '2026-11-06', unused: false }).filter(q => q.packId === NOV);
  expect(nov6.length).toBeGreaterThan(0);
  expect(nov6.every(q => q.weekIntroduced === '2026-11-02')).toBe(true);
});

test('Nov 9 review: exact days, the Grade 2 government items, and new items under unused ids', () => {
  const dec = novApprovals.decisions as Record<string, string>, hold = novApprovals.held as Record<string, string>;
  const nov = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === NOV);
  const item = (id: string) => nov.find(q => q.batchItemId === id)!;
  // Laws question removed; the Nov 16 government items were held, then removed in the Nov 16 review.
  // The Nov 30 review released their hold, but the Nov 16 removal still stands.
  expect(dec['2-jp-13']).toBe('remove');
  for (const id of ['2-jp-19', '2-fc-13']) expect(dec[id]).toBe('remove');
  for (const id of ['2-jp-13', '2-jp-19', '2-fc-13']) expect(nov.map(q => q.batchItemId)).not.toContain(id);
  for (const id of ['2-jp-19', '2-fc-13']) expect(hold[id]).toBeUndefined();
  // Teaching days from the lesson plans.
  expect(item('2-jp-8').taughtOn).toBe('2026-11-10');
  expect(item('2-jp-9').taughtOn).toBe('2026-11-12');
  expect(item('1-jp-11').taughtOn).toBe('2026-11-11');
  expect(item('5-fc-5').taughtOn).toBe('2026-11-09');
  // The bundle reused three Nov 2 ids for different questions; both the old and the renamed new items ship.
  expect(item('1-jp-w1').question).toContain('compound word');
  expect(item('1-jp-w3').question).toContain('kelp forest');
  expect(item('1-jp-w4').question).toContain('deepest parts of the ocean');
  expect(item('5-jp-w2').question).toContain('cap/cept');
  // Nothing from the week of Nov 9 is visible the Friday before.
  const engine = createQuestionEngine(classroomQuestions({}));
  for (const grade of ['K', '1', '2', '3', '4', '5'] as const) {
    const early = engine.getQuestions({ grade, range: 'current', asOf: '2026-11-06', unused: false }).filter(q => q.packId === NOV);
    expect(early.some(q => q.weekIntroduced === '2026-11-09')).toBe(false);
  }
});

test('December batch: approved Nov 30, Dec 7 and Dec 14 items ship; removed and Kindergarten photo words do not', () => {
  const dec = decApprovals.decisions as Record<string, string>, hold = decApprovals.held as Record<string, string>;
  const qs = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === DEC);
  expect(pacedJeopardy.filter(q => q.packId === DEC).length).toBe(131);
  expect(pacedCorners.filter(q => q.packId === DEC).length).toBe(96);
  for (const q of qs) { expect(dec[q.batchItemId]).toBe('approve'); expect(hold[q.batchItemId]).toBeUndefined(); }
  expect(new Set(qs.map(q => q.weekIntroduced))).toEqual(new Set(['2026-11-30', '2026-12-07', '2026-12-14']));
  const words = pacingBank.filter(w => w.evidenceId.startsWith('paced-2026-12-'));
  expect(words.length).toBe(144);
  expect(words.some(w => w.grade === 'K')).toBe(false);
  for (const id of ['K-sb-2', 'K-sb-4', 'K-sb-12', 'K-sb-14']) expect(dec[id]).toBe('remove');
  // After the Dec 13 review: 16 Kindergarten items held for pictures (15 photo words, K-jp-w1), the Grade 2 word "after",
  // three Grade 2 matter items, two Grade 4 weather fronts items and two Grade 5 flashback items.
  expect(Object.keys(hold)).toHaveLength(24);
  // Georgia First People: 2-jp-6 released for Nov 30 (class teaches it now); 2-jp-14 and 2-fc-9 removed.
  expect(hold['2-jp-6']).toBeUndefined();
  expect(qs.find(q => q.batchItemId === '2-jp-6')!.taughtOn).toBe('2026-11-30');
  for (const id of ['2-jp-14', '2-fc-9']) { expect(dec[id]).toBe('remove'); expect(qs.map(q => q.batchItemId)).not.toContain(id); }
  // Nothing is visible before Nov 30, and every item is Current on its taught day.
  for (const q of qs) {
    expect(questionStatus(q, '2026-11-27')).toBeNull();
    expect(questionStatus(q, questionTaughtDate(q)!)).toBe('current');
  }
});

test('Nov 16 review: new days, holds and removals for the week of Nov 16', () => {
  const dec = novApprovals.decisions as Record<string, string>, hold = novApprovals.held as Record<string, string>;
  const nov = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === NOV);
  const ids = nov.map(q => q.batchItemId);
  const item = (id: string) => nov.find(q => q.batchItemId === id)!;
  // Exact days from the classroom plans; the circuits items move to Friday.
  expect(item('K-fc-10').taughtOn).toBe('2026-11-17');
  expect(item('1-fc-10').taughtOn).toBe('2026-11-16');
  expect(item('1-jp-16').taughtOn).toBe('2026-11-17');
  expect(item('2-fc-12').taughtOn).toBe('2026-11-17');
  expect(item('5-jp-21').taughtOn).toBeUndefined();
  expect(questionTaughtDate(item('5-jp-21'))).toBe('2026-11-20');
  // Held until a plan showed the topic, then re-dated to the Dec 14 week (Dec 13 review), so removed here.
  for (const id of ['3-jp-12', '3-fc-9', '4-jp-16', '4-fc-10']) {
    expect(dec[id]).toBe('remove'); expect(hold[id]).toBeUndefined(); expect(ids).not.toContain(id);
  }
  // Later re-dated to the weeks the class teaches them (Nov 30 review), so removed here.
  for (const id of ['K-fc-11', 'K-fc-12', '1-jp-13', '2-jp-14', '2-fc-9']) { expect(dec[id]).toBe('remove'); expect(ids).not.toContain(id); }
  // Removed (K-jp-w3 was a removed new item, so it was never added).
  for (const id of ['3-jp-13', '3-fc-10', '5-jp-16', '5-fc-10']) { expect(dec[id]).toBe('remove'); expect(ids).not.toContain(id); }
  expect(ids).not.toContain('K-jp-w3');
  // Kept as is.
  for (const id of ['K-jp-19', 'K-fc-14', '1-jp-15', '3-jp-16', '3-fc-12', '5-jp-18', '5-jp-19', '5-jp-17', '5-fc-11']) expect(ids).toContain(id);
});

test('Nov 30 review: new days, holds and re-dated copies for the week of Nov 30', () => {
  const dec = decApprovals.decisions as Record<string, string>, hold = decApprovals.held as Record<string, string>;
  const novHold = novApprovals.held as Record<string, string>;
  const qs = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === DEC);
  const ids = qs.map(q => q.batchItemId);
  const item = (id: string) => qs.find(q => q.batchItemId === id)!;
  const words = pacingBank.filter(w => w.evidenceId.startsWith('paced-2026-12-'));
  // Exact days from the class plans.
  expect(item('K-jp-0').taughtOn).toBe('2026-12-03');
  expect(item('K-jp-1').taughtOn).toBe('2026-12-04');
  expect(item('1-fc-3').taughtOn).toBe('2026-11-30');
  expect(item('1-jp-1').taughtOn).toBe('2026-12-01');
  expect(item('2-jp-4').taughtOn).toBe('2026-12-02');
  expect(item('2-jp-5').taughtOn).toBe('2026-12-01');
  expect(item('3-jp-0').taughtOn).toBe('2026-12-02');
  expect(words.find(w => w.evidenceId === 'paced-2026-12-1-sb-5')!.curriculum.earliestEligible).toBe('2026-12-02');
  // Held until the class reached them, then re-dated (Dec 13 review); the Letter U words keep their photo hold.
  for (const id of ['1-fc-0', '2-jp-0', '2-fc-4', '3-jp-1', '3-fc-1', '4-fc-2']) { expect(dec[id]).toBe('remove'); expect(hold[id]).toBeUndefined(); expect(ids).not.toContain(id); }
  for (const id of ['1-sb-0', '2-sb-0', '3-sb-0']) expect(words.map(w => w.evidenceId)).not.toContain(`paced-2026-12-${id}`);
  for (const id of ['K-sb-0', 'K-sb-1', 'K-sb-3']) expect(hold[id]).toContain('photo');
  // New Nov 30 items, including re-dated copies of removed Nov 16 items.
  for (const id of ['K-fc-w1', 'K-fc-w2', '1-jp-w1', '1-fc-w1', '2-jp-w3', '2-fc-w1', '3-jp-w1', '3-fc-w1']) expect(ids).toContain(id);
  expect(item('K-fc-w2').question).toContain('tree');
  expect(words.map(w => w.word)).toEqual(expect.arrayContaining(['brick', 'swing', 'people', 'boat', 'nectar', 'illustration']));
  for (const id of ['K-jp-w1', 'K-sb-w1']) { expect(hold[id]).toBeDefined(); expect(ids).not.toContain(id); }
  // Kept on hold in November.
  expect(novHold['2-jp-16']).toBeDefined();
});

test('Nov 29 re-check: class-pace holds, re-dated copies and new Nov 30 – Dec 14 items', () => {
  const dec = decApprovals.decisions as Record<string, string>, hold = decApprovals.held as Record<string, string>;
  const novDec = novApprovals.decisions as Record<string, string>, novHold = novApprovals.held as Record<string, string>;
  const qs = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === DEC);
  const ids = qs.map(q => q.batchItemId);
  const item = (id: string) => qs.find(q => q.batchItemId === id)!;
  const words = pacingBank.filter(w => w.evidenceId.startsWith('paced-2026-12-'));
  // Still held: no class plan shows matter yet. The other class-pace holds were re-dated in the Dec 13 review.
  for (const id of ['2-jp-20', '2-fc-13', '2-fc-14']) { expect(hold[id]).toContain('Nov 29 review'); expect(ids).not.toContain(id); }
  for (const id of ['K-jp-8', 'K-fc-6', 'K-fc-8', 'K-jp-12', '1-fc-5', '2-jp-7', '2-fc-5', '2-jp-15', '2-fc-10', 'K-sb-5', 'K-sb-13']) {
    expect(dec[id]).toBe('remove'); expect(hold[id]).toBeUndefined(); expect(ids).not.toContain(id);
  }
  for (const id of ['1-sb-9', '2-sb-10', '2-sb-20']) expect(words.map(w => w.evidenceId)).not.toContain(`paced-2026-12-${id}`);
  // Re-dated: the old copies are removed and the new ones ship on the class plan's day.
  for (const id of ['1-sb-26', '1-sb-27', '1-sb-28', '1-sb-29']) { expect(novDec[id]).toBe('remove'); expect(novHold[id]).toBeUndefined(); }
  for (const id of ['2-jp-11', '2-jp-16']) { expect(dec[id]).toBe('remove'); expect(ids).not.toContain(id); }
  expect(item('2-jp-w4').taughtOn).toBe('2026-12-04');
  expect(item('2-jp-w5').taughtOn).toBe('2026-12-03');
  expect(words.find(w => w.evidenceId === 'paced-2026-12-1-sb-w7')!.word).toBe('could');
  expect(words.find(w => w.evidenceId === 'paced-2026-12-1-sb-w7')!.curriculum.earliestEligible).toBe('2026-12-04');
  // New items ship.
  for (const id of ['K-fc-w3', 'K-jp-w2', '1-jp-w5', '1-fc-w2', '2-fc-w3', '2-jp-w11', '5-fc-w1']) expect(ids).toContain(id);
  expect(item('2-fc-w7').taughtOn).toBe('2026-12-15');
  expect(words.map(w => w.word)).toContain('kicked');
});

test('Dec 13 review: items re-dated to the class pace, new holds, and copies that move between batches', () => {
  const novDec = novApprovals.decisions as Record<string, string>;
  const dec = decApprovals.decisions as Record<string, string>, hold = decApprovals.held as Record<string, string>;
  const janDec = janApprovals.decisions as Record<string, string>, janHold = janApprovals.held as Record<string, string>;
  const all = [...pacedJeopardy, ...pacedCorners];
  const item = (pack: string, id: string) => all.find(q => q.packId === pack && q.batchItemId === id)!;
  const word = (evidenceId: string) => pacingBank.find(w => w.evidenceId === evidenceId)!;
  // Exact days from the Dec 7 and Dec 14 class plans.
  expect(item(DEC, 'K-jp-w3').taughtOn).toBe('2026-12-18');
  expect(item(DEC, '1-fc-w3').taughtOn).toBe('2026-12-10');
  expect(item(DEC, '1-fc-w4').taughtOn).toBe('2026-12-14');
  expect(item(DEC, '2-fc-w8').taughtOn).toBe('2026-12-14');
  expect(item(DEC, '3-jp-w2').taughtOn).toBe('2026-12-11');
  expect(word('paced-2026-12-2-sb-w19').word).toBe('knee');
  expect(word('paced-2026-12-2-sb-w19').curriculum.earliestEligible).toBe('2026-12-17');
  // November items that moved to December: story mountain, and weather and climate.
  for (const id of ['3-sb-18', '3-jp-12', '3-fc-9', '4-sb-23', '4-sb-25', '4-jp-16', '4-fc-10', '4-fc-11']) expect(novDec[id]).toBe('remove');
  expect(item(DEC, '3-jp-w3').question).toContain('story mountain');
  expect(item(DEC, '4-fc-w1').question).toContain('CLIMATE');
  expect(word('paced-2026-12-3-sb-w9').word).toBe('climax');
  // December items that moved to January, after winter break.
  for (const id of ['1-sb-12', '2-sb-13', '2-sb-20']) expect(dec[id]).toBe('remove');
  expect(word('paced-2027-01-1-sb-10').word).toBe('jump');
  expect(word('paced-2027-01-1-sb-10').curriculum.earliestEligible).toBe('2027-01-08');
  expect(word('paced-2027-01-2-sb-13').word).toBe('farm');
  expect(word('paced-2027-01-2-sb-13').curriculum.earliestEligible).toBe('2027-01-15');
  // Pearl Harbor moved from the Jan 4 week to the Jan 11 week; citing a source moved to the Jan 18 week.
  for (const id of ['5-jp-3', '2-jp-4', '2-sb-8', '1-sb-7']) expect(janDec[id]).toBe('remove');
  expect(questionTaughtDate(item(JAN, '5-jp-6'))).toBe('2027-01-15');
  expect(questionTaughtDate(item(JAN, '2-jp-14'))).toBe('2027-01-22');
  // Held: the class has not reached these.
  for (const id of ['4-jp-10', '4-fc-6', '5-sb-w1', '5-jp-w1']) { expect(hold[id]).toContain('Dec 13 review'); expect(item(DEC, id)).toBeUndefined(); }
  expect(hold['2-sb-17']).toBeDefined();
  expect(pacingBank.some(w => ['flashback', 'after'].includes(w.word) && w.evidenceId.startsWith('paced-2026-12-'))).toBe(false);
  // Re-dated Kindergarten words still wait for photos.
  for (const id of ['K-sb-w6', 'K-sb-w12']) expect(hold[id]).toContain('photo');
  for (const id of ['K-sb-9', 'K-sb-16']) expect(janHold[id]).toContain('photo');
  // A moved word is in the bank once, not once per batch.
  const keys = pacingBank.map(w => `${w.grade}-${w.word}`);
  expect(new Set(keys).size).toBe(keys.length);
});

test('January batch: approved Jan 4, Jan 11, Jan 18 and Jan 25 week items ship from Tue Jan 5; Kindergarten photo words do not', () => {
  const dec = janApprovals.decisions as Record<string, string>, hold = janApprovals.held as Record<string, string>;
  const qs = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === JAN);
  expect(pacedJeopardy.filter(q => q.packId === JAN).length).toBe(149);
  expect(pacedCorners.filter(q => q.packId === JAN).length).toBe(108);
  for (const q of qs) { expect(dec[q.batchItemId]).toBe('approve'); expect(hold[q.batchItemId]).toBeUndefined(); }
  expect(new Set(qs.map(q => q.weekIntroduced))).toEqual(new Set(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']));
  const words = pacingBank.filter(w => w.evidenceId.startsWith('paced-2027-01-'));
  expect(words.length).toBe(184);
  expect(words.some(w => w.grade === 'K')).toBe(false);
  expect(Object.keys(hold)).toHaveLength(25);
  for (const v of Object.values(hold)) expect(v).toBe('Kindergarten photo not made yet (image generation)');
  // Every paced question loads into its game; nothing shows before students return on Tue Jan 5.
  const loaded = new Set(classroomQuestions({}).map(q => q.id));
  for (const q of pacedJeopardy.filter(q => q.packId === JAN)) expect(loaded.has(q.id)).toBe(true);
  for (const q of pacedCorners.filter(q => q.packId === JAN)) expect(cornerBank.some(c => c.id === q.id)).toBe(true);
  for (const q of qs) {
    expect(questionTaughtDate(q)! >= '2027-01-05').toBe(true);
    expect(questionTaughtDate(q)).not.toBe('2027-01-18'); // MLK Day, no school
    expect(questionStatus(q, '2027-01-04')).toBeNull();
    expect(questionStatus(q, questionTaughtDate(q)!)).toBe('current');
  }
  const engine = createQuestionEngine(classroomQuestions({}));
  expect(engine.getQuestions({ grade: '3', range: 'current', asOf: '2027-01-08', unused: false }).some(q => q.packId === JAN)).toBe(true);
  expect(eligible('3', 'Mixed Academic', 'current', '2027-01-08').some(q => q.packId === JAN)).toBe(true);
  expect(selectBank({ grade: '3', mode: 'current', cutoff: '2027-01-08', priorGrade: false }).some(w => words.some(x => x.word === w.word))).toBe(true);
});

test('Dec 27 review: Kindergarten items re-dated to the class pace, and "she\'s" removed from the Jan 4 week', () => {
  const dec = janApprovals.decisions as Record<string, string>, hold = janApprovals.held as Record<string, string>;
  const qs = [...pacedJeopardy, ...pacedCorners].filter(q => q.packId === JAN);
  const ids = qs.map(q => q.batchItemId);
  const item = (id: string) => qs.find(q => q.batchItemId === id)!;
  // "Plan your story" moved from Tue Jan 5 to the Jan 11 week.
  for (const id of ['K-jp-0', 'K-fc-2', '1-jp-1']) { expect(dec[id]).toBe('remove'); expect(ids).not.toContain(id); }
  for (const id of ['K-jp-w1', 'K-fc-w1']) expect(questionTaughtDate(item(id))).toBe('2027-01-15');
  // The matching "he's" question stays in the Jan 18 week.
  expect(item('1-jp-16').weekIntroduced).toBe('2027-01-18');
  // The -an/-ap/-at picture words moved to the Jan 25 week, and the copies still wait for photos.
  for (let n = 17; n <= 24; n++) { expect(dec[`K-sb-${n}`]).toBe('remove'); expect(hold[`K-sb-${n}`]).toBeUndefined(); }
  for (let n = 1; n <= 8; n++) { expect(dec[`K-sb-w${n}`]).toBe('approve'); expect(hold[`K-sb-w${n}`]).toContain('photo'); }
  // The letter-review items stay on Jan 6 and 7.
  for (const id of ['K-jp-1', 'K-jp-2', 'K-fc-0', 'K-fc-1']) expect(['2027-01-06', '2027-01-07']).toContain(questionTaughtDate(item(id)));
});

test('February batch: approved Feb 1 week items ship and load in every game; Kindergarten photo words do not', () => {
  const dec = febApprovals.decisions as Record<string, string>, hold = febApprovals.held as Record<string, string>;
  const jeopardy = pacedJeopardy.filter(q => q.packId === FEB), corners = pacedCorners.filter(q => q.packId === FEB);
  const qs = [...jeopardy, ...corners];
  expect(jeopardy.length).toBe(37);
  expect(corners.length).toBe(25);
  for (const q of qs) { expect(dec[q.batchItemId]).toBe('approve'); expect(hold[q.batchItemId]).toBeUndefined(); }
  expect(new Set(qs.map(q => q.weekIntroduced))).toEqual(new Set(['2027-02-01']));
  const words = pacingBank.filter(w => w.evidenceId.startsWith('paced-2027-02-'));
  expect(words.length).toBe(48);
  expect(words.some(w => w.grade === 'K')).toBe(false);
  expect(Object.keys(hold).sort()).toEqual(Array.from({ length: 9 }, (_, n) => `K-sb-${n}`));
  for (const v of Object.values(hold)) expect(v).toBe('Kindergarten photo not made yet (image generation)');
  // Trace's Jan 1 wording edit: Confederate raids reached the North after Gettysburg, so it was the last major invasion.
  const gettysburg = corners.find(q => q.batchItemId === '4-fc-3')!;
  expect(gettysburg.answer).toBe('The Union won, ending the last major Confederate invasion of the North');
  expect(gettysburg.explanation).toContain('last major Confederate invasion');
  const loaded = new Set(classroomQuestions({}).map(q => q.id));
  for (const q of jeopardy) expect(loaded.has(q.id)).toBe(true);
  for (const q of corners) expect(cornerBank.some(c => c.id === q.id)).toBe(true);
  for (const q of qs) {
    expect(questionStatus(q, '2027-01-29')).toBeNull();
    expect(questionStatus(q, questionTaughtDate(q)!)).toBe('current');
  }
  const engine = createQuestionEngine(classroomQuestions({}));
  for (const grade of ['K', '1', '2', '3', '4', '5'] as const) {
    expect(engine.getQuestions({ grade, range: 'current', asOf: '2027-02-05', unused: false }).some(q => q.packId === FEB)).toBe(true);
    expect(eligible(grade, 'Mixed Academic', 'current', '2027-02-05').some(q => q.packId === FEB)).toBe(true);
    if (grade !== 'K') expect(selectBank({ grade, mode: 'current', cutoff: '2027-02-05', priorGrade: false }).some(w => words.some(x => x.id === w.id))).toBe(true);
  }
});

test('January and February photo words on hold: every "also accept" reason is one word the build will take', () => {
  type Accept = { letter: string; because: string };
  for (const { rows, edits, hold, count } of [
    { rows: janReview, edits: janApprovals.edits, hold: janApprovals.held, count: 25 },
    { rows: febReview, edits: febApprovals.edits, hold: febApprovals.held, count: 9 },
  ]) {
    const held = (rows as { id: string; item: { word?: string; alsoAccept?: Accept[] } }[]).filter(r => r.id in hold);
    expect(held).toHaveLength(count);
    for (const r of held) {
      const item = { ...r.item, ...(edits as Record<string, { alsoAccept?: Accept[] }>)[r.id] };
      for (const a of item.alsoAccept ?? []) {
        expect(a.because, r.id).toMatch(/^[a-z]{1,16}$/);
        expect(a.because[0].toUpperCase(), r.id).toBe(a.letter);
        expect(a.letter, r.id).not.toBe(item.word![0].toUpperCase());
      }
    }
  }
});

test('Four Corners answers are spread over the corners by the build, without changing any question', () => {
  const reviewed: Record<string, { rows: unknown; edits: unknown }> = {
    [OCT]: { rows: octReview, edits: approvals.edits }, [NOV]: { rows: novReview, edits: novApprovals.edits }, [DEC]: { rows: decReview, edits: decApprovals.edits }, [JAN]: { rows: janReview, edits: janApprovals.edits },
    [FEB]: { rows: febReview, edits: febApprovals.edits },
  };
  type Item = { choices: string[]; correctIndex: number };
  for (const [pack, { rows, edits }] of Object.entries(reviewed)) {
    const qs = pacedCorners.filter(q => q.packId === pack);
    const counts = [0, 1, 2, 3].map(corner => qs.filter(q => q.correctIndex === corner).length);
    expect(Math.max(...counts) / qs.length, `${pack} ${counts}`).toBeLessThanOrEqual(0.35);
    const items = new Map((rows as { id: string; item: Item }[]).map(r => [r.id, { ...r.item, ...(edits as Record<string, Partial<Item>>)[r.id] }]));
    for (const q of qs) {
      // The same four choices and the same right answer Trace approved.
      const item = items.get(q.batchItemId)!;
      expect([...q.choices].sort(), q.id).toEqual([...item.choices].sort());
      expect(q.answer, q.id).toBe(item.choices[item.correctIndex]);
      expect(q.choices[q.correctIndex], q.id).toBe(q.answer);
      // "None of them" and the like, number choices, and text that names a choice by its place keep their order.
      item.choices.forEach((choice, i) => { if (/^(all|none) of |^(both|neither)\b/i.test(choice)) expect(q.choices[i], q.id).toBe(choice); });
      if (item.choices.every(c => /\d/.test(c)) || /\b(first|second|third|fourth|last) choice\b/i.test(q.explanation)) expect(q.choices, q.id).toEqual(item.choices);
    }
  }
  // The topic packs were already even and keep the order they were written in.
  for (const pack of ['classthread-paced-2026-27-decoding', 'classthread-paced-2026-27-k-sight-words']) {
    const qs = pacedCorners.filter(q => q.packId === pack);
    for (const corner of [0, 1, 2, 3]) expect(qs.filter(q => q.correctIndex === corner).length / qs.length).toBeLessThanOrEqual(0.35);
  }
});
