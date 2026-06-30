// Pure auto-scheduler (ported from the tested original; decoupled from the DOM/global state).
import { calcH, shiftHours, shiftDataFor, sameSlot } from './shifts.js';

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffleR(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function stdev(xs) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length);
}

function slotsForWeekday(w, shiftReqs) {
  const slots = [];
  shiftReqs.forEach((r) => {
    if (!(r.days || []).includes(w)) return;
    const h = calcH(r.start, r.end);
    if (h <= 0) return;
    for (let k = 0; k < (r.count || 0); k++) slots.push({ start: r.start, end: r.end, hours: h });
  });
  return slots;
}

// One greedy construction (randomised tie-breaking; we run many and keep the best).
function buildOnce(employees, shiftReqs, days, opts, helpers, seed) {
  const { getShift, isUnavail } = helpers;
  const rng = mulberry32((seed * 2654435761) >>> 0);
  const hours = {}; employees.forEach((e) => (hours[e.id] = 0));
  const gen = days.map(() => ({})); // position -> { empId: shiftData }
  const taken = days.map(() => new Set());
  const understaff = [];

  if (opts.mode === 'fill') {
    days.forEach((dy, p) => {
      employees.forEach((e) => {
        const sh = getShift(e.id, dy.key);
        if (sh && sh.type !== 'off') { taken[p].add(e.id); hours[e.id] += shiftHours(sh); }
      });
    });
  }

  shuffleR([0, 1, 2, 3, 4, 5, 6], rng).forEach((p) => {
    const dy = days[p], w = dy.weekday;
    let slots = slotsForWeekday(w, shiftReqs);

    if (opts.mode === 'fill') {
      employees.forEach((e) => {
        if (!taken[p].has(e.id)) return;
        const sh = getShift(e.id, dy.key);
        if (!sh || sh.type === 'off') return;
        const idx = slots.findIndex((s) => sameSlot(sh, s.start, s.end));
        if (idx >= 0) slots.splice(idx, 1);
      });
    }

    slots.sort((a, b) => b.hours - a.hours); // longer (more constraining) first

    const canTake = (e, h) => !(opts.hardMax && e.hoursMax > 0 && hours[e.id] + h > e.hoursMax);
    const prio = (e) => {
      const cap = e.hoursMax > 0 ? e.hoursMax : 44;
      let pr;
      if (opts.hitMin && e.hoursMin > 0 && hours[e.id] < e.hoursMin) pr = 1e6 + (e.hoursMin - hours[e.id]);
      else if (!opts.hardMax && e.hoursMax > 0 && hours[e.id] >= e.hoursMax) pr = -1e4 - (hours[e.id] - e.hoursMax);
      else pr = (1 - hours[e.id] / cap) * 100;
      return pr + rng();
    };
    const avail = (h) => employees.filter(
      (e) => !taken[p].has(e.id) && (e.dispo ? e.dispo.includes(w) : true) && !isUnavail(e.id, dy.key) && canTake(e, h)
    );

    slots.forEach((slot) => {
      const pool = avail(slot.hours).sort((a, b) => prio(b) - prio(a));
      const e = pool[0];
      if (e) { gen[p][e.id] = shiftDataFor(slot.start, slot.end); taken[p].add(e.id); hours[e.id] += slot.hours; }
      else understaff.push({ pos: p, start: slot.start, end: slot.end });
    });
  });

  let cost = understaff.length * 1000;
  employees.forEach((e) => { if (e.hoursMin > 0 && hours[e.id] < e.hoursMin) cost += (e.hoursMin - hours[e.id]) * 10; });
  employees.forEach((e) => { if (e.hoursMax > 0 && hours[e.id] > e.hoursMax) cost += (hours[e.id] - e.hoursMax) * 50; });
  cost += stdev(employees.filter((e) => e.hoursMax > 0).map((e) => hours[e.id] / e.hoursMax)) * 5;
  return { gen, hours, understaff, cost };
}

// days: [{ date, key, weekday }]. helpers: { getShift, isUnavail }.
// Returns { assignments: [{employeeId, date, data}], hours, understaff, totalSlots }.
export function generate(employees, shiftReqs, days, opts, helpers) {
  const totalSlots = shiftReqs.reduce(
    (s, r) => s + ((r.days && r.days.length && calcH(r.start, r.end) > 0) ? (r.count || 0) * r.days.length : 0),
    0
  );
  if (totalSlots === 0) return { assignments: [], hours: {}, understaff: [], totalSlots: 0 };

  let best = null, bestCost = Infinity;
  for (let i = 0; i < 80; i++) {
    const r = buildOnce(employees, shiftReqs, days, opts, helpers, i + 1);
    if (r.cost < bestCost) { bestCost = r.cost; best = r; }
  }

  const assignments = [];
  days.forEach((dy, p) => {
    Object.entries(best.gen[p]).forEach(([employeeId, data]) => {
      assignments.push({ employeeId, date: dy.key, data });
    });
  });
  return { assignments, hours: best.hours, understaff: best.understaff, totalSlots };
}
