// Reads the plan from the issue (or the manual run's input), checks every field, and writes plan.json.
// Any field that is missing or not valid stops the run, and plan.json stays as it was.
import { readFileSync, writeFileSync } from 'node:fs';

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
let text = process.env.PLAN_INPUT || event.issue?.body || '';
if (text.length > 20000) bad('too long');
const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
if (fence) text = fence[1];

let p;
try { p = JSON.parse(text); } catch { bad('not JSON'); }

function bad(why) { console.error('Bad plan: ' + why); process.exit(1); }
const real = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z'));
const date = v => (v === null || v === undefined || v === '' ? null : real(v) ? v : bad('date ' + v));
const need = v => date(v) ?? bad('a date is missing');
const time = v => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) && +v.slice(0, 2) < 24 && +v.slice(3) < 60 ? v : bad('time ' + v));
const mins = v => (Number.isInteger(v) && v >= 0 && v <= 600 ? v : bad('minutes ' + v));
const hours = k => { const h = p.hours?.[k] ?? bad('hours ' + k); return { at: time(h.at), focus: mins(h.focus), other: mins(h.other), thesis: mins(h.thesis) }; };

const board1 = need(p.board?.day1);
const out = {
  start: need(p.start),
  classes: need(p.classes),
  gap: mins(p.gap),
  hours: { break: hours('break'), class: hours('class'), weekend: hours('weekend') },
  midterms: Object.fromEntries(['math', 'laws', 'surveying', 'geodesy', 'cartography'].map(k => [k, date(p.midterms?.[k])])),
  finals: { day1: date(p.finals?.day1), day2: date(p.finals?.day2) },
  board: { day1: board1, day2: date(p.board?.day2) ?? board1 },
};
if (typeof p.updated === 'string' && !isNaN(Date.parse(p.updated))) out.updated = p.updated;

writeFileSync('plan.json', JSON.stringify(out, null, 2) + '\n');
console.log('plan.json written');
