// Shift-type helpers (ported verbatim).
export const TIME_OPTS = ['12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00','21:30','22:00','22:30','23:00'];

export function calcH(s, e) {
  const [sh, sm] = s.split(':').map(Number);
  const [eh, em] = e.split(':').map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}

export function shiftHours(shift) {
  if (!shift || shift.type === 'off') return 0;
  if (shift.type === 'open') return 5;
  if (shift.type === 'close') return 6;
  if (shift.type === 'full') return 11;
  if (shift.type === 'custom') return calcH(shift.start, shift.end);
  return 0;
}

// minutes-from-midnight start/end for positioning, or null
export function shiftTimes(shift) {
  if (!shift || shift.type === 'off') return null;
  if (shift.type === 'open') return { s: 12 * 60, e: 17 * 60 };
  if (shift.type === 'close') return { s: 17 * 60, e: 23 * 60 };
  if (shift.type === 'full') return { s: 12 * 60, e: 23 * 60 };
  if (shift.type === 'custom' && shift.start && shift.end) {
    const [sh, sm] = shift.start.split(':').map(Number);
    const [eh, em] = shift.end.split(':').map(Number);
    if (isNaN(sh) || isNaN(eh)) return null;
    return { s: sh * 60 + sm, e: eh * 60 + em };
  }
  return null;
}

export function shiftDataFor(start, end) {
  if (start === '12:00' && end === '17:00') return { type: 'open' };
  if (start === '17:00' && end === '23:00') return { type: 'close' };
  if (start === '12:00' && end === '23:00') return { type: 'full' };
  return { type: 'custom', start, end };
}

export function sameSlot(sh, start, end) {
  if (sh.type === 'open') return start === '12:00' && end === '17:00';
  if (sh.type === 'close') return start === '17:00' && end === '23:00';
  if (sh.type === 'full') return start === '12:00' && end === '23:00';
  if (sh.type === 'custom') return sh.start === start && sh.end === end;
  return false;
}

export function fmtClock(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return m === 0 ? h + 'h' : h + 'h' + String(m).padStart(2, '0');
}

export function fmtHm(t) {
  const a = t.split(':');
  return a[1] === '00' ? a[0] + 'h' : a[0] + 'h' + a[1];
}

// Calendar overlap-packing: assigns .col and .cols so concurrent shifts sit side by side.
export function packDay(evs) {
  evs.sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster = [], colEnds = [], clusterMaxEnd = -Infinity;
  const flush = () => {
    const n = colEnds.length || 1;
    cluster.forEach((ev) => (ev.cols = n));
    cluster = []; colEnds = []; clusterMaxEnd = -Infinity;
  };
  evs.forEach((ev) => {
    if (cluster.length && ev.s >= clusterMaxEnd) flush();
    let placed = false;
    for (let i = 0; i < colEnds.length; i++) {
      if (ev.s >= colEnds[i]) { ev.col = i; colEnds[i] = ev.e; placed = true; break; }
    }
    if (!placed) { ev.col = colEnds.length; colEnds.push(ev.e); }
    cluster.push(ev);
    clusterMaxEnd = Math.max(clusterMaxEnd, ev.e);
  });
  flush();
  return evs;
}
