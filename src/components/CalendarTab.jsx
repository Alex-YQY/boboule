import { useData } from '../DataContext.jsx';
import { DAYS_SHORT, dateKey } from '../lib/dates.js';
import { shiftTimes, shiftHours, packDay, fmtClock } from '../lib/shifts.js';

const CAL_OPEN = 12, CAL_CLOSE = 23, CAL_HOUR_PX = 46;

export default function CalendarTab({ openShift }) {
  const { employees, days, getShift, isUnavail, empWeekHours } = useData();
  const fmtD = new Intl.DateTimeFormat('fr-CA', { month: 'short', day: 'numeric' });
  const todayKey = dateKey(new Date());

  const perDay = days.map((dy) => {
    const ds = dy.key;
    const evs = []; let count = 0, hours = 0;
    employees.forEach((emp) => {
      const shift = getShift(emp.id, ds);
      const t = shiftTimes(shift);
      if (!t) return;
      const s = Math.max(t.s, CAL_OPEN * 60), e = Math.min(t.e, CAL_CLOSE * 60);
      if (e <= s) return;
      const unavail = isUnavail(emp.id, ds);
      const notInDispo = emp.dispo && !emp.dispo.includes(dy.weekday);
      const conflict = unavail || notInDispo;
      const over = emp.hoursMax > 0 && empWeekHours(emp.id) > emp.hoursMax;
      evs.push({ emp, shift, s, e, rawS: t.s, rawE: t.e, conflict, over, ds });
      count++; hours += shiftHours(shift);
    });
    packDay(evs);
    return { dy, ds, evs, count, hours, today: ds === todayKey };
  });

  const totalEvents = perDay.reduce((n, x) => n + x.count, 0);
  const hours = [];
  for (let h = CAL_OPEN; h <= CAL_CLOSE; h++) hours.push(h);

  return (
    <div>
      <div className="cal-note">
        <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Vue calendrier</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: 'var(--text-tertiary)' }} />Barre gauche = couleur de l'employé</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: 'transparent', outline: '1.5px solid var(--red-border)', outlineOffset: -1 }} />Conflit dispo</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: 'transparent', outline: '1.5px solid var(--amber-border)', outlineOffset: -1 }} />Dépassement</span>
        <span className="legend-item"><i className="ti ti-click" style={{ fontSize: 13 }} /> Clique un quart pour le modifier</span>
      </div>
      {totalEvents === 0 && (
        <div className="cal-empty"><i className="ti ti-calendar-off" /> Aucun quart planifié cette semaine. Ajoute des quarts depuis l'onglet « Horaires ».</div>
      )}
      <div className="cal-wrap">
        <div className="cal-grid">
          <div className="cal-head">
            <div className="cal-corner" />
            {perDay.map((x) => (
              <div key={x.ds} className={'cal-day-head' + (x.today ? ' is-today' : '')} title={x.count + ' quart(s) · ' + x.hours + 'h planifiées'}>
                <div className="cal-dh-day">{DAYS_SHORT[x.dy.weekday]}</div>
                <div className="cal-dh-date">{fmtD.format(x.dy.date)}</div>
                <div className={x.count > 0 ? 'cal-dh-meta has' : 'cal-dh-meta'}>{x.count > 0 ? x.count + ' · ' + x.hours + 'h' : '—'}</div>
              </div>
            ))}
          </div>
          <div className="cal-body">
            <div className="cal-times">
              {hours.map((h) => (
                <div key={h} className="cal-hr" style={{ top: (h - CAL_OPEN) * CAL_HOUR_PX }}>{h}h</div>
              ))}
            </div>
            {perDay.map((x) => (
              <div key={x.ds} className={'cal-day-col' + (x.today ? ' is-today' : '')}>
                {x.evs.map((ev, idx) => {
                  const top = (ev.s - CAL_OPEN * 60) / 60 * CAL_HOUR_PX;
                  const h = Math.max((ev.e - ev.s) / 60 * CAL_HOUR_PX, 16);
                  const n = ev.cols || 1, gap = 2;
                  const leftPct = (ev.col / n) * 100;
                  const isCompact = h < 30;
                  const timeLabel = fmtClock(ev.rawS) + '–' + fmtClock(ev.rawE);
                  const flag = ev.conflict
                    ? <i className="ti ti-alert-triangle cal-ev-flag" style={{ fontSize: 10, color: 'var(--red-strong)' }} />
                    : ev.over
                      ? <i className="ti ti-clock cal-ev-flag" style={{ fontSize: 10, color: 'var(--amber-strong)' }} />
                      : null;
                  const showNote = !isCompact && h >= 44 && !!ev.shift.note;
                  const title = ev.emp.name + ' · ' + timeLabel + (ev.shift.note ? ' · ' + ev.shift.note : '') + (ev.conflict ? ' · conflit dispo' : '') + (ev.over ? ' · dépassement heures' : '');
                  const cls = 'cal-ev' + (isCompact ? ' compact' : '') + (ev.conflict ? ' is-conflict' : ev.over ? ' is-over' : '');
                  return (
                    <button
                      key={ev.emp.id + '-' + idx}
                      className={cls}
                      style={{ top, height: h, left: `calc(${leftPct}% + 1px)`, width: `calc(${100 / n}% - ${gap}px)`, background: ev.emp.color + '22', borderLeftColor: ev.emp.color }}
                      title={title}
                      onClick={() => openShift(ev.emp.id, ev.ds)}
                    >
                      <div className="cal-ev-name">{flag}{flag ? ' ' : ''}{ev.emp.name}</div>
                      <div className="cal-ev-time">{timeLabel}</div>
                      {showNote && <div className="cal-ev-note">{ev.shift.note}</div>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
